import { useState, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import { buildPresentationPdf, presentationFileName, DEFAULT_TECHNICAL_NOTICE } from "@/lib/exportPresentationPdf";
import PresentationBasicFields from "./PresentationBasicFields";
import PresentationRepeatableEditor from "./PresentationRepeatableEditor";
import { Eye, FileDown, Loader2, Save, Shield, User, Package, Layers, LifeBuoy, ScrollText, Info, Hash, FileText } from "lucide-react";

// ── Definição de campos por aba ─────────────────────────────────────────────

// Objeto do Seguro: campos dinâmicos genéricos com nome/valor editável
const OBJETO_FIELDS = [
  { key: "label", label: "Nome do Campo", placeholder: "Ex: Veículo, Equipamento, Cultura…" },
  { key: "value", label: "Valor / Conteúdo", placeholder: "Ex: Toyota Corolla 2024", col2: false },
];

const OPTION_FIELDS = [
  { key: "name", label: "Nome da Opção", placeholder: "Ex: Opção 1 — Bradesco" },
  { key: "insurer", label: "Seguradora" },
  { key: "product", label: "Produto" },
  { key: "proposal_number", label: "Nº da Proposta" },
  { key: "total_premium", label: "Prêmio Total", placeholder: "R$ 0,00" },
  { key: "net_premium", label: "Prêmio Líquido", placeholder: "R$ 0,00" },
  { key: "deductible", label: "Franquia Principal", placeholder: "R$ 0,00" },
  { key: "deductible_type", label: "Tipo de Franquia", placeholder: "Ex: Normal, Reduzida" },
  { key: "installments_count", label: "Nº de Parcelas", placeholder: "Ex: 10" },
  { key: "installment_value", label: "Valor da Parcela", placeholder: "R$ 0,00" },
  { key: "payment_method", label: "Forma de Pagamento", placeholder: "Ex: Cartão, Boleto" },
  { key: "payment_notes", label: "Informação sobre Juros / Taxas", placeholder: "Ex: sem juros" },
  { key: "validity", label: "Validade da Opção", placeholder: "Ex: 21/08/2026" },
  { key: "highlights", label: "Destaques (separe por vírgula)", placeholder: "100% FIPE, R$ 400 mil RCF, 400 km Guincho", col2: true },
  { key: "commercial_note", label: "Observação Comercial", type: "textarea" },
  { key: "recommended", label: "⭐ Marcar como Recomendada", type: "checkbox" },
];

const COVERAGE_FIELDS = [
  { key: "category", label: "Categoria", placeholder: "Ex: Coberturas do Veículo, RCF…" },
  { key: "name", label: "Nome da Cobertura" },
  { key: "limit", label: "Limite / Condição", placeholder: "Ex: R$ 400.000,00 ou 100% FIPE" },
  { key: "deductible", label: "Franquia", placeholder: "Ex: R$ 2.000,00" },
  { key: "notes", label: "Observação", type: "textarea" },
];

const ASSISTANCE_FIELDS = [
  { key: "name", label: "Nome da Assistência" },
  { key: "limit", label: "Limite / Distância", placeholder: "Ex: 400 km" },
  { key: "uses", label: "Utilizações", placeholder: "Ex: Ilimitado" },
  { key: "description", label: "Descrição", type: "textarea" },
];

const CLAUSE_FIELDS = [
  { key: "title", label: "Título da Cláusula" },
  { key: "text", label: "Texto Completo", type: "textarea" },
];

const INFO_FIELDS = [
  { key: "title", label: "Título do Bloco" },
  { key: "description", label: "Conteúdo", type: "textarea" },
];

// ── Inicialização do formulário ──────────────────────────────────────────────

function buildInitialForm(quote, base, settings) {
  if (base) {
    // Reaproveita os dados da versão anterior sem os metadados de ID
    const { id, created_date, updated_date, created_by_id, pdf_url, status, is_current, ...rest } = base;
    return { ...rest };
  }
  // Carrega automaticamente da cotação — sem alterar a cotação original
  const closing = quote.closing || {};
  return {
    // Dados Básicos — Cliente
    insured_name: quote.client_name || "",
    insured_document: quote.client_cpf_cnpj || "",
    insured_phone: quote.insured_phone || "",
    insured_email: quote.insured_email || "",
    insured_address: closing.address || "",
    insured_city: closing.city || "",
    insured_cep: closing.cep || "",
    // Identificação da apresentação
    title: "",
    subtitle: "",
    branch: quote.type || "",
    insurance_type: quote.type || "",
    process_number: quote.process_number || "",
    presentation_date: new Date().toISOString().slice(0, 10),
    validity_date: "",
    coverage_start: closing.coverage_start || quote.closing_coverage_start || "",
    coverage_end: closing.coverage_end || "",
    // Responsáveis
    salesperson_name: quote.salesperson_name || "",
    operator_name: quote.operator_name || "",
    preposto_name: quote.preposto_name || "",
    reseller_name: quote.preposto_revenda_name || "",
    // Comercial
    insurer: quote.closed_insurer || quote.insurer || "",
    product: "",
    proposal_number: "",
    premium_value: quote.total_premium ? `R$ ${Number(quote.total_premium).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "",
    payment_method: "",
    // Listas dinâmicas
    items: [],
    options: [],
    coverages: [],
    assistances: [],
    clauses: [],
    additional_infos: [],
    // Texto de encerramento
    general_notes: "",
    technical_notice: settings?.technical_notice || DEFAULT_TECHNICAL_NOTICE,
  };
}

// ── Componente principal ─────────────────────────────────────────────────────

export default function PresentationFormDialog({ open, onOpenChange, quote, baseVersion, nextVersion, settings, user, onSaved }) {
  const [form, setForm] = useState(() => buildInitialForm(quote, baseVersion, settings));
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState(false);
  const [activeTab, setActiveTab] = useState("basico");

  const set = useCallback((k, v) => setForm((f) => ({ ...f, [k]: v })), []);

  const currentPresentation = () => ({
    ...form,
    quote_id: quote.id,
    process_number: quote.process_number,
    version: nextVersion,
    salesperson_email: quote.salesperson_email || "",
  });

  const handlePreview = async () => {
    setPreviewing(true);
    try {
      const doc = await buildPresentationPdf(currentPresentation(), quote, settings || {});
      window.open(doc.output("bloburl"), "_blank");
    } finally {
      setPreviewing(false);
    }
  };

  const persist = async (status) => {
    const presentationData = currentPresentation();
    let pdfUrl = null;

    if (status === "generated") {
      const doc = await buildPresentationPdf(presentationData, quote, settings || {});
      const blob = doc.output("blob");
      const filename = presentationFileName(presentationData, quote);
      const file = new File([blob], filename, { type: "application/pdf" });
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      pdfUrl = file_url;

      await base44.entities.QuotePresentation.updateMany(
        { quote_id: quote.id, is_current: true },
        { $set: { is_current: false } }
      );
    }

    const record = await base44.entities.QuotePresentation.create({
      ...presentationData,
      status,
      is_current: status === "generated",
      ...(pdfUrl ? { pdf_url: pdfUrl } : {}),
      created_by_email: user?.email || "",
      created_by_name: user?.full_name || user?.email || "",
    });

    await base44.entities.QuoteTimeline.create({
      quote_id: quote.id,
      process_number: quote.process_number,
      user_email: user?.email || "",
      user_role: user?.role || "",
      event_type: status === "generated" ? "apresentacao_gerada" : "apresentacao_rascunho",
      description: `Apresentação ${status === "generated" ? "gerada" : "salva como rascunho"} (versão ${nextVersion}) por ${user?.full_name || user?.email}`,
    });

    return record;
  };

  const handleSaveDraft = async () => {
    setDraft(true);
    try {
      const record = await persist("draft");
      onSaved && onSaved(record);
      onOpenChange(false);
    } finally {
      setDraft(false);
    }
  };

  const handleGenerate = async () => {
    setSaving(true);
    try {
      const record = await persist("generated");
      onSaved && onSaved(record);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const busy = saving || previewing || draft;

  const TABS = [
    { value: "basico", label: "Dados Básicos", icon: User },
    { value: "objeto", label: "Objeto do Seguro", icon: Package },
    { value: "opcoes", label: "Opções", icon: Layers },
    { value: "coberturas", label: "Coberturas", icon: Shield },
    { value: "assistencias", label: "Assistências", icon: LifeBuoy },
    { value: "clausulas", label: "Cláusulas", icon: ScrollText },
    { value: "adicionais", label: "Info. Adicionais", icon: Info },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border inset-0 left-0 top-0 translate-x-0 translate-y-0 max-w-none w-full h-full sm:rounded-none flex flex-col p-0 gap-0">
        {/* Header — identidade Sistema de Propostas */}
        <DialogHeader className="relative px-6 pt-4 pb-3 border-b border-border shrink-0 bg-card overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-primary/70 to-secondary" />
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden">
                <img
                  src="https://media.base44.com/images/public/69cabd222d819e03fe99d9ec/b9ba8cd95_download1.png"
                  alt="Wallerius Corretora de Seguros"
                  className="h-7 w-auto object-contain"
                />
              </div>
              <div className="hidden sm:flex flex-col leading-tight pl-3 border-l border-border">
                <span className="text-[10px] uppercase tracking-[0.16em] text-primary font-semibold">Sistema de Propostas</span>
                <span className="text-[12px] text-foreground/80 font-medium">Apresentação Comercial</span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-primary bg-primary/10 border border-primary/20 rounded-full px-2.5 py-1">
                <Hash className="h-3 w-3" /> Versão {nextVersion}
              </span>
              <DialogTitle className="font-heading text-base text-right">
                {baseVersion ? "Editar Apresentação" : "Criar Apresentação da Cotação"}
              </DialogTitle>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-foreground/80 bg-muted/60 border border-border rounded-md px-2 py-1"><FileText className="h-3 w-3 text-muted-foreground" />Processo nº {quote.process_number}</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-foreground/80 bg-muted/60 border border-border rounded-md px-2 py-1"><User className="h-3 w-3 text-muted-foreground" />Segurado: {quote.client_name || "-"}</span>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-foreground/80 bg-muted/60 border border-border rounded-md px-2 py-1"><Package className="h-3 w-3 text-muted-foreground" />Ramo: {quote.type || "-"}</span>
          </div>
        </DialogHeader>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col flex-1 overflow-hidden">
        <div className="shrink-0 border-b border-border bg-muted/40 px-3 py-2">
          <TabsList className="flex flex-wrap h-auto gap-1 rounded-lg bg-transparent p-0">
            {TABS.map((t) => {
              const Icon = t.icon;
              return (
                <TabsTrigger
                  key={t.value}
                  value={t.value}
                  className="rounded-md border border-transparent data-[state=active]:border-primary/20 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-soft bg-transparent text-xs px-2.5 py-1.5 gap-1.5"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

          <div className="flex-1 overflow-y-auto px-6 py-6 bg-gradient-to-b from-background to-muted/30">
           <div className="max-w-5xl mx-auto">
            <TabsContent value="basico" className="mt-0">
              <PresentationBasicFields form={form} set={set} />
            </TabsContent>

            <TabsContent value="objeto" className="mt-0">
              <div className="mb-3">
                <p className="text-xs text-muted-foreground">
                  Adicione os dados do bem/risco segurado. Cada linha é um campo que aparecerá no PDF. Use os botões para reordenar, duplicar ou ocultar.
                </p>
              </div>
              <PresentationRepeatableEditor
                label="Campos do Objeto do Seguro"
                addLabel="Adicionar Campo"
                fields={OBJETO_FIELDS}
                items={form.items}
                setItems={(v) => set("items", v)}
              />
            </TabsContent>

            <TabsContent value="opcoes" className="mt-0">
              <div className="mb-3">
                <p className="text-xs text-muted-foreground">
                  Configure as opções comerciais que aparecerão no PDF. Marque "Recomendada" para destacar uma opção. Inclua as coberturas de cada opção no próprio card — elas aparecerão agrupadas no PDF. Oculte opções sem removê-las.
                </p>
              </div>
              <PresentationRepeatableEditor
                label="Opções Apresentadas"
                addLabel="Adicionar Opção"
                fields={OPTION_FIELDS}
                items={form.options}
                setItems={(v) => set("options", v)}
                defaultItem={{ coverages: [] }}
                nestedEditor={(item, updateItem) => (
                  <div className="rounded-lg bg-muted/30 p-3 border border-border/50">
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Shield className="h-3.5 w-3.5 text-primary" />
                      <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">Coberturas desta Opção</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mb-2">
                      Liste as coberturas específicas deste produto/seguradora. Use o campo "Categoria" para agrupar no PDF.
                    </p>
                    <PresentationRepeatableEditor
                      label="Coberturas da Opção"
                      addLabel="Adicionar Cobertura"
                      fields={COVERAGE_FIELDS}
                      items={item.coverages || []}
                      setItems={(v) => updateItem({ ...item, coverages: v })}
                    />
                  </div>
                )}
              />
            </TabsContent>

            <TabsContent value="coberturas" className="mt-0">
              <div className="mb-3">
                <p className="text-xs text-muted-foreground">
                  Liste as coberturas da proposta com seus limites. Use o campo "Categoria" para agrupar (ex: Coberturas do Veículo, RCF, Assistências).
                </p>
              </div>
              <PresentationRepeatableEditor
                label="Coberturas"
                addLabel="Adicionar Cobertura"
                fields={COVERAGE_FIELDS}
                items={form.coverages}
                setItems={(v) => set("coverages", v)}
              />
            </TabsContent>

            <TabsContent value="assistencias" className="mt-0">
              <PresentationRepeatableEditor
                label="Assistências"
                addLabel="Adicionar Assistência"
                fields={ASSISTANCE_FIELDS}
                items={form.assistances}
                setItems={(v) => set("assistances", v)}
              />
            </TabsContent>

            <TabsContent value="clausulas" className="mt-0">
              <PresentationRepeatableEditor
                label="Cláusulas"
                addLabel="Adicionar Cláusula"
                fields={CLAUSE_FIELDS}
                items={form.clauses}
                setItems={(v) => set("clauses", v)}
              />
            </TabsContent>

            <TabsContent value="adicionais" className="mt-0">
              <div className="space-y-3">
                <PresentationRepeatableEditor
                  label="Informações Adicionais"
                  addLabel="Adicionar Bloco"
                  fields={INFO_FIELDS}
                  items={form.additional_infos}
                  setItems={(v) => set("additional_infos", v)}
                />
                <div className="pt-2 border-t border-border">
                  <label className="text-xs text-muted-foreground block mb-1">Aviso Legal / Nota Técnica (editável)</label>
                  <textarea
                    rows={4}
                    value={form.technical_notice || ""}
                    onChange={(e) => set("technical_notice", e.target.value)}
                    className="w-full rounded-md border border-input bg-muted/40 px-3 py-2 text-sm resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              </div>
            </TabsContent>
           </div>
          </div>
        </Tabs>

        {/* Footer fixo */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-border bg-card shrink-0">
          <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={handleSaveDraft} className="gap-1.5">
              {draft ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Salvar Rascunho
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={busy} onClick={handlePreview} className="gap-1.5">
              {previewing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Eye className="h-3.5 w-3.5" />}
              Pré-visualizar
            </Button>
            <Button type="button" size="sm" disabled={busy} onClick={handleGenerate} className="bg-primary text-primary-foreground gap-1.5">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
              {saving ? "Gerando PDF…" : "Gerar PDF"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}