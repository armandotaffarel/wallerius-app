import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import RamoSelectStep from "@/components/quotes/RamoSelectStep";
import ClientDataStep from "@/components/quotes/ClientDataStep";
import RuralDetailsStep from "@/components/quotes/RuralDetailsStep";
import GenericDetailsStep from "@/components/quotes/GenericDetailsStep";
import EquipmentDetailsStep from "@/components/quotes/EquipmentDetailsStep";
import QuoteDocumentsUpload from "@/components/quoteprocess/QuoteDocumentsUpload";
import QuoteTemplateBar from "@/components/quoteprocess/QuoteTemplateBar";
import { getCategory } from "@/lib/quoteBranchConfig";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";

export default function CadastroForm({ quote, canEdit, onSent, showSendButton = true }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState({ ramo: quote.type === "A definir" ? "" : quote.type, client_name: quote.client_name || "", client_cpf_cnpj: quote.client_cpf_cnpj || "", ...(quote.details || {}) });
  const [sending, setSending] = useState(false);
  const [savingCadastro, setSavingCadastro] = useState(false);
  const [error, setError] = useState("");
  const saveTimer = useRef(null);
  const category = getCategory(form.ramo);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleCoverage = (c) => setForm((f) => ({ ...f, coverages: (f.coverages || []).includes(c) ? f.coverages.filter((x) => x !== c) : [...(f.coverages || []), c] }));
  const applyTemplate = (details) => setForm((f) => ({ ...f, ...details }));

  const lmi = () => (parseFloat(form.area_ha) || 0) * (parseFloat(form.productivity) || 0) * (parseFloat(form.price_per_bag) || 0) * ((parseFloat(form.coverage_level) || 70) / 100);
  const grossPremium = (rate = 0.04) => lmi() * rate;
  const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

  useEffect(() => {
    if (!canEdit || quote.status !== "cadastrando") return;
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      // `documents` precisa ser gravado no campo top-level do Quote (array de strings),
      // não só dentro de `details.documents` (objetos), para que os PDFs anexados no
      // Cadastro apareçam no registro da apólice ao finalizar o processo.
      const documentUrls = (form.documents || []).map((d) => (typeof d === "string" ? d : d?.url)).filter(Boolean);
      base44.entities.Quote.update(quote.id, { type: form.ramo || "A definir", client_name: form.client_name, client_cpf_cnpj: form.client_cpf_cnpj, details: form, documents: documentUrls });
    }, 800);
    return () => clearTimeout(saveTimer.current);
  }, [form, canEdit, quote.id, quote.status]);

  // Quando o processo está vinculado a um cliente cadastrado (Client), trazer para o
  // formulário os demais dados (telefone, UF, município) que ainda não existem, sem
  // sobrescrever o que o usuário já preencheu manualmente.
  useEffect(() => {
    let cancelled = false;
    if (!quote.client_id) return;
    base44.entities.Client.get(quote.client_id)
      .then((client) => {
        if (cancelled || !client) return;
        setForm((f) => ({
          ...f,
          client_name: f.client_name || client.name || "",
          client_cpf_cnpj: f.client_cpf_cnpj || client.cpf_cnpj || "",
          client_phone: f.client_phone || client.phone || "",
          state: f.state || client.state || "",
          city: f.city || client.city || "",
        }));
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [quote.client_id]);

  const handleSend = async () => {
    setError("");
    if (!form.ramo || !form.client_name || !String(form.client_name).trim()) { setError("Preencha o ramo e o nome/razão social do cliente antes de enviar."); return; }
    if (!form.client_cpf_cnpj || !String(form.client_cpf_cnpj).trim()) { setError("Informe o CPF/CNPJ do segurado antes de enviar."); return; }
    if (!form.state || !String(form.state).trim()) { setError("Informe o Estado (UF) do segurado antes de enviar."); return; }
    setSending(true);
    const documentUrls = (form.documents || []).map((d) => (typeof d === "string" ? d : d?.url)).filter(Boolean);
    await base44.entities.Quote.update(quote.id, { type: form.ramo, client_name: form.client_name, details: form, documents: documentUrls });
    const res = await base44.functions.invoke("quoteProcessAction", { action: "send_to_quotation", quote_id: quote.id });
    setSending(false);
    if (res.data?.error) { setError(res.data.error); return; }
    onSent();
  };

  // Salvar cadastro após o processo ter saído da etapa de cadastro (inclui processos
  // já fechados). Diferente do autosave (que só roda em "cadastrando"), este botão
  // grava explicitamente o cadastro e propaga nome/CPF/ramo para o fechamento, a
  // apólice e a comissão vinculadas — para corrigir o processo depois de fechado.
  const handleSaveCadastro = async () => {
    setError("");
    if (!form.client_name || !String(form.client_name).trim()) { setError("Preencha o nome/razão social do cliente antes de salvar."); return; }
    if (!form.client_cpf_cnpj || !String(form.client_cpf_cnpj).trim()) { setError("Informe o CPF/CNPJ do segurado antes de salvar."); return; }
    if (!form.state || !String(form.state).trim()) { setError("Informe o Estado (UF) do segurado antes de salvar."); return; }
    setSavingCadastro(true);
    const documentUrls = (form.documents || []).map((d) => (typeof d === "string" ? d : d?.url)).filter(Boolean);
    const res = await base44.functions.invoke("quoteProcessAction", {
      action: "update_cadastro",
      quote_id: quote.id,
      type: form.ramo || "A definir",
      client_name: form.client_name,
      client_cpf_cnpj: form.client_cpf_cnpj,
      details: form,
      documents: documentUrls,
    });
    setSavingCadastro(false);
    if (res.data?.error) {
      setError(res.data.error);
      toast({ title: "Erro ao salvar cadastro", description: res.data.error, variant: "destructive" });
      return;
    }
    toast({ title: "Cadastro atualizado", description: "As alterações foram salvas e propagadas para o fechamento e a apólice." });
    onSent();
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-5">
      <h3 className="text-sm font-heading font-semibold">Cadastro do Processo</h3>
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Ramo de Seguro</p>
        <RamoSelectStep value={form.ramo} onChange={(v) => set("ramo", v)} />
      </div>
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Dados do Cliente</p>
        <ClientDataStep form={form} set={set} showProperty={category === "rural"} />
      </div>
      {canEdit && form.ramo && (
        <QuoteTemplateBar ramo={form.ramo} form={form} applyTemplate={applyTemplate} canEdit={canEdit} user={user} />
      )}
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Detalhes</p>
        {category === "rural"
          ? <RuralDetailsStep form={form} set={set} toggleCoverage={toggleCoverage} lmi={lmi} grossPremium={grossPremium} fmt={fmt} />
          : category === "equipamento"
          ? <EquipmentDetailsStep form={form} set={set} />
          : <GenericDetailsStep form={form} set={set} />}
      </div>
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-2">Anexos</p>
        <QuoteDocumentsUpload form={form} set={set} />
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {canEdit && showSendButton && (
        <div className="flex justify-end pt-2 border-t border-border">
          <Button disabled={sending} onClick={handleSend} className="bg-primary text-primary-foreground">
            {sending ? "Enviando..." : "ENVIAR PARA A COTAÇÃO"}
          </Button>
        </div>
      )}
      {canEdit && quote.status !== "cadastrando" && (
        <div className="flex justify-end pt-2 border-t border-border">
          <Button disabled={savingCadastro} onClick={handleSaveCadastro} className="bg-primary text-primary-foreground">
            {savingCadastro ? "Salvando..." : "Salvar Alterações do Cadastro"}
          </Button>
        </div>
      )}
    </div>
  );
}