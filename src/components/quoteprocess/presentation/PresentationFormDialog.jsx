import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import { buildPresentationPdf, presentationFileName, DEFAULT_TECHNICAL_NOTICE } from "@/lib/exportPresentationPdf";
import PresentationBasicFields from "./PresentationBasicFields";
import PresentationRepeatableEditor from "./PresentationRepeatableEditor";
import { Eye, FileDown, Loader2 } from "lucide-react";

const ITEM_FIELDS = [
  { key: "type", label: "Tipo" }, { key: "description", label: "Descrição" },
  { key: "brand", label: "Marca" }, { key: "model", label: "Modelo" },
  { key: "year", label: "Ano" }, { key: "plate", label: "Placa" },
  { key: "serial_number", label: "Número de Série" }, { key: "location", label: "Localização" },
  { key: "insured_value", label: "Valor Segurado" }, { key: "notes", label: "Observações", type: "textarea" },
];
const OPTION_FIELDS = [
  { key: "name", label: "Nome da Opção" }, { key: "insurer", label: "Seguradora" },
  { key: "product", label: "Produto" }, { key: "net_premium", label: "Prêmio Líquido" },
  { key: "total_premium", label: "Prêmio Total" }, { key: "payment_method", label: "Forma de Pagamento" },
  { key: "installments_count", label: "Nº de Parcelas" }, { key: "installment_value", label: "Valor da Parcela" },
  { key: "deductible", label: "Franquia" }, { key: "commission_rate", label: "Comissão (%)" },
  { key: "notes", label: "Observações", type: "textarea" }, { key: "recommended", label: "Opção Recomendada", type: "checkbox" },
];
const NAME_DESC_FIELDS = [
  { key: "name", label: "Nome" }, { key: "limit", label: "Limite Contratado" },
  { key: "description", label: "Descrição", type: "textarea" }, { key: "notes", label: "Observações", type: "textarea" },
];
const CLAUSE_FIELDS = [
  { key: "name", label: "Nome da Cláusula" }, { key: "condition", label: "Condição" },
  { key: "description", label: "Descrição", type: "textarea" }, { key: "notes", label: "Observações", type: "textarea" },
];
const INFO_FIELDS = [
  { key: "title", label: "Título" },
  { key: "description", label: "Descrição", type: "textarea" }, { key: "notes", label: "Observações", type: "textarea" },
];

function buildInitialForm(quote, base, settings) {
  if (base) {
    const { id, created_date, updated_date, created_by_id, ...rest } = base;
    return { ...rest };
  }
  return {
    insured_name: quote.client_name || "", insured_document: quote.client_cpf_cnpj || "",
    insurance_type: quote.type || "", branch: quote.type || "", insurer: quote.closed_insurer || quote.insurer || "",
    product: "", proposal_number: "", premium_value: "", payment_method: "", validity_date: "", presentation_date: new Date().toISOString().slice(0, 10),
    salesperson_name: quote.salesperson_name || "", reseller_name: quote.preposto_revenda_name || "",
    general_notes: "", technical_notice: settings?.technical_notice || DEFAULT_TECHNICAL_NOTICE,
    items: [], options: [], coverages: [], assistances: [], clauses: [], additional_infos: [],
  };
}

export default function PresentationFormDialog({ open, onOpenChange, quote, baseVersion, nextVersion, settings, user, onSaved }) {
  const [form, setForm] = useState(() => buildInitialForm(quote, baseVersion, settings));
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const currentPresentation = () => ({
    ...form,
    quote_id: quote.id,
    process_number: quote.process_number,
    version: nextVersion,
    salesperson_email: quote.salesperson_email || "",
  });

  const handlePreview = async () => {
    setPreviewing(true);
    const doc = await buildPresentationPdf(currentPresentation(), quote, settings || {});
    window.open(doc.output("bloburl"), "_blank");
    setPreviewing(false);
  };

  const handleGenerate = async () => {
    setSaving(true);
    const presentationData = currentPresentation();
    const doc = await buildPresentationPdf(presentationData, quote, settings || {});
    const blob = doc.output("blob");
    const filename = presentationFileName(presentationData, quote);
    const file = new File([blob], filename, { type: "application/pdf" });
    const { file_url } = await base44.integrations.Core.UploadFile({ file });

    await base44.entities.QuotePresentation.updateMany(
      { quote_id: quote.id, is_current: true },
      { $set: { is_current: false } }
    );
    const created = await base44.entities.QuotePresentation.create({
      ...presentationData, status: "generated", is_current: true, pdf_url: file_url,
      created_by_email: user?.email || "", created_by_name: user?.full_name || "",
    });
    await base44.entities.QuoteTimeline.create({
      quote_id: quote.id, process_number: quote.process_number, user_email: user?.email || "", user_role: user?.role || "",
      event_type: "apresentacao_gerada", description: `Apresentação da cotação gerada (versão ${nextVersion}) por ${user?.full_name || user?.email}`,
    });
    setSaving(false);
    onSaved && onSaved(created);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">Criar Apresentação da Cotação</DialogTitle>
          <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 pt-1">
            <span>Processo nº {quote.process_number}</span>
            <span>Segurado: {quote.client_name || "-"}</span>
            <span>Ramo: {quote.type || "-"}</span>
            <span>Vendedor: {quote.salesperson_name || "-"}</span>
            <span>Operador: {quote.operator_name || "-"}</span>
            <span>Versão {nextVersion}</span>
          </div>
        </DialogHeader>

        <Tabs defaultValue="basico" className="w-full">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="basico">Dados Básicos</TabsTrigger>
            <TabsTrigger value="objeto">Objeto do Seguro</TabsTrigger>
            <TabsTrigger value="opcoes">Opções</TabsTrigger>
            <TabsTrigger value="coberturas">Coberturas</TabsTrigger>
            <TabsTrigger value="assistencias">Assistências</TabsTrigger>
            <TabsTrigger value="clausulas">Cláusulas</TabsTrigger>
            <TabsTrigger value="adicionais">Info. Adicionais</TabsTrigger>
          </TabsList>

          <TabsContent value="basico" className="pt-3"><PresentationBasicFields form={form} set={set} /></TabsContent>
          <TabsContent value="objeto" className="pt-3">
            <PresentationRepeatableEditor label="Objeto do Seguro" addLabel="Adicionar Item" fields={ITEM_FIELDS} items={form.items} setItems={(v) => set("items", v)} />
          </TabsContent>
          <TabsContent value="opcoes" className="pt-3">
            <PresentationRepeatableEditor label="Opções Apresentadas" addLabel="Adicionar Opção" fields={OPTION_FIELDS} items={form.options} setItems={(v) => set("options", v)} />
          </TabsContent>
          <TabsContent value="coberturas" className="pt-3">
            <PresentationRepeatableEditor label="Coberturas" addLabel="Adicionar Cobertura" fields={NAME_DESC_FIELDS} items={form.coverages} setItems={(v) => set("coverages", v)} />
          </TabsContent>
          <TabsContent value="assistencias" className="pt-3">
            <PresentationRepeatableEditor label="Assistências" addLabel="Adicionar Assistência" fields={NAME_DESC_FIELDS} items={form.assistances} setItems={(v) => set("assistances", v)} />
          </TabsContent>
          <TabsContent value="clausulas" className="pt-3">
            <PresentationRepeatableEditor label="Cláusulas Amparadas" addLabel="Adicionar Cláusula" fields={CLAUSE_FIELDS} items={form.clauses} setItems={(v) => set("clauses", v)} />
          </TabsContent>
          <TabsContent value="adicionais" className="pt-3">
            <PresentationRepeatableEditor label="Informações Adicionais" addLabel="Adicionar Informação" fields={INFO_FIELDS} items={form.additional_infos} setItems={(v) => set("additional_infos", v)} />
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 pt-3 border-t border-border">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button type="button" variant="outline" disabled={previewing || saving} onClick={handlePreview} className="gap-1.5">
            {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />} Pré-visualizar
          </Button>
          <Button type="button" disabled={saving || previewing} onClick={handleGenerate} className="bg-primary text-primary-foreground gap-1.5">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />} {saving ? "Gerando..." : "Gerar PDF"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}