import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import { Upload, FileText, Loader2 } from "lucide-react";

const empty = {
  insured_name: "", insured_document: "", insured_email: "", insured_phone: "",
  zip_code: "", street: "", number: "", complement: "", neighborhood: "", city: "", state: "",
  coverage_start: "", coverage_end: "", payment_method: "", installments_count: "", notes: "",
};

// Espelha as informações já digitadas no processo (Cadastro / Registro de
// Fechamento / Solicitação de Cotação) para o formulário de transmissão, evitando
// redigitação. Dados já salvos em `quote.closing` sempre têm prioridade.
const buildInitial = (q) => ({
  ...empty,
  insured_name: q?.client_name || "",
  insured_document: q?.client_cpf_cnpj || "",
  insured_email: q?.insured_email || "",
  insured_phone: q?.insured_phone || "",
  coverage_start: q?.closing_coverage_start || "",
  payment_method: q?.payment_method || "",
  installments_count: q?.installments_count || "",
  city: q?.details?.city || "",
  state: q?.details?.state || "",
  ...(q?.closing || {}),
});

export default function ClosingForm({ quote, canEdit, onSaveDraft, onSendToTransmission }) {
  const [form, setForm] = useState(() => buildInitial(quote));
  const [docs, setDocs] = useState(quote.closing_documents || []);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => { setForm(buildInitial(quote)); setDocs(quote.closing_documents || []); }, [quote.id]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setDocs((d) => [...d, file_url]);
    setUploading(false);
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    await onSaveDraft({ closing: form, closing_documents: docs });
    setSaving(false);
  };

  const handleSend = async () => {
    setSending(true);
    await onSendToTransmission({ closing: form, closing_documents: docs });
    setSending(false);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-4">
      <h3 className="text-sm font-heading font-semibold">Dados para Fechamento e Transmissão</h3>

      <div>
        <p className="text-xs font-semibold text-foreground mb-2">Dados do Segurado</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><Label className="text-xs">Nome ou Razão Social *</Label><Input disabled={!canEdit} value={form.insured_name} onChange={(e) => set("insured_name", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">CPF ou CNPJ *</Label><Input disabled={!canEdit} value={form.insured_document} onChange={(e) => set("insured_document", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">E-mail</Label><Input disabled={!canEdit} type="email" value={form.insured_email} onChange={(e) => set("insured_email", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Telefone</Label><Input disabled={!canEdit} value={form.insured_phone} onChange={(e) => set("insured_phone", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">CEP</Label><Input disabled={!canEdit} value={form.zip_code} onChange={(e) => set("zip_code", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Logradouro</Label><Input disabled={!canEdit} value={form.street} onChange={(e) => set("street", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Número</Label><Input disabled={!canEdit} value={form.number} onChange={(e) => set("number", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Complemento</Label><Input disabled={!canEdit} value={form.complement} onChange={(e) => set("complement", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Bairro</Label><Input disabled={!canEdit} value={form.neighborhood} onChange={(e) => set("neighborhood", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Cidade</Label><Input disabled={!canEdit} value={form.city} onChange={(e) => set("city", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Estado</Label><Input disabled={!canEdit} value={form.state} onChange={(e) => set("state", e.target.value)} className="bg-muted/50" /></div>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-foreground mb-2">Dados do Seguro</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <div><Label className="text-xs">Início da Vigência *</Label><Input disabled={!canEdit} type="date" value={form.coverage_start} onChange={(e) => set("coverage_start", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Fim da Vigência</Label><Input disabled={!canEdit} type="date" value={form.coverage_end} onChange={(e) => set("coverage_end", e.target.value)} className="bg-muted/50" /></div>
          <div>
            <Label className="text-xs">Forma de Pagamento</Label>
            <Select disabled={!canEdit} value={form.payment_method} onValueChange={(v) => set("payment_method", v)}>
              <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cartao">Cartão</SelectItem>
                <SelectItem value="boleto">Boleto</SelectItem>
                <SelectItem value="debito">Débito em Conta</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label className="text-xs">Nº de Parcelas</Label><Input disabled={!canEdit} type="number" value={form.installments_count} onChange={(e) => set("installments_count", e.target.value)} className="bg-muted/50" /></div>
        </div>
        <div className="mt-3"><Label className="text-xs">Observações</Label><Textarea disabled={!canEdit} value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className="bg-muted/50" /></div>
      </div>

      <div>
        <p className="text-xs font-semibold text-foreground mb-2">Documentos</p>
        <div className="space-y-1.5">
          {docs.map((d, i) => (
            <a key={i} href={d} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 bg-muted/30 rounded-lg px-3 py-2 border border-border/50 text-xs text-primary hover:underline">
              <FileText className="h-3.5 w-3.5 shrink-0" /> Documento {i + 1}
            </a>
          ))}
          {canEdit && (
            <label className="flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
              <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar documento"}</span>
              <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
          )}
        </div>
      </div>

      {canEdit && (
        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button variant="outline" disabled={saving} onClick={handleSaveDraft}>{saving ? "Salvando..." : "Salvar Rascunho"}</Button>
          <Button disabled={sending || !form.insured_name || !form.insured_document || !form.coverage_start} onClick={handleSend} className="bg-primary text-primary-foreground">
            {sending ? "Enviando..." : "Enviar para a Transmissão"}
          </Button>
        </div>
      )}
    </div>
  );
}