import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { base44 } from "@/api/base44Client";
import { Upload, Loader2, X } from "lucide-react";

const empty = {
  insurer: "", product: "", net_premium: 0, total_premium: 0, commission_rate: "", passthrough_rate: "",
  deductible: "", installments_count: "", installment_value: "", coverages: "", assistances: "",
  validity_date: "", notes: "", pdf_urls: [], recommended: false,
};

// Normaliza uma proposta existente para o formato do formulário (strings numéricas como texto).
const fromProposal = (p) => ({
  ...empty,
  ...p,
  commission_rate: p.commission_rate != null ? String(p.commission_rate) : "",
  passthrough_rate: p.passthrough_rate != null ? String(p.passthrough_rate) : "",
  installments_count: p.installments_count != null ? String(p.installments_count) : "",
  pdf_urls: Array.isArray(p.pdf_urls) ? p.pdf_urls : (p.pdf_url ? [{ url: p.pdf_url, name: "Proposta.pdf" }] : []),
});

export default function ProposalFormDialog({ open, onOpenChange, onSave, editing }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [insurers, setInsurers] = useState([]);

  useEffect(() => {
    base44.entities.Insurer.filter({ active: true }, "name").then(setInsurers);
  }, []);

  // Pré-preenche o formulário quando aberto para edição, ou limpa para nova proposta.
  useEffect(() => {
    if (open) {
      setForm(editing ? fromProposal(editing) : empty);
    }
  }, [open, editing]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    const uploaded = [];
    for (const file of files) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      uploaded.push({ url: file_url, name: file.name });
    }
    set("pdf_urls", [...(form.pdf_urls || []), ...uploaded]);
    setUploading(false);
    e.target.value = "";
  };

  const removeDoc = (doc) => set("pdf_urls", (form.pdf_urls || []).filter((d) => d !== doc));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.insurer) {
      alert("Selecione a seguradora.");
      return;
    }
    setSaving(true);
    const rate = parseFloat(form.commission_rate) || 0;
    const passRate = parseFloat(form.passthrough_rate) || 0;
    await onSave({
      ...form,
      commission_rate: rate,
      commission_value: Math.round((form.net_premium || 0) * rate) / 100,
      passthrough_rate: passRate,
      passthrough_value: Math.round((form.net_premium || 0) * passRate) / 100,
      installments_count: form.installments_count ? parseInt(form.installments_count, 10) : null,
      installment_value: form.installment_value || null,
    });
    setSaving(false);
    setForm(empty);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="font-heading">{editing ? "Editar Proposta" : "Adicionar Proposta"}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Seguradora *</Label>
              <Select value={form.insurer} onValueChange={(v) => set("insurer", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {insurers.map((i) => <SelectItem key={i.id} value={i.name}>{i.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div><Label className="text-xs">Produto</Label><Input value={form.product} onChange={(e) => set("product", e.target.value)} className="bg-muted/50" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Prêmio Líquido (R$) *</Label><CurrencyInput required value={form.net_premium} onChange={(v) => set("net_premium", v)} className="bg-muted/50" /></div>
            <div><Label className="text-xs">Prêmio Total (R$) *</Label><CurrencyInput required value={form.total_premium} onChange={(v) => set("total_premium", v)} className="bg-muted/50" /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Comissão (%) *</Label><Input required type="number" step="0.01" value={form.commission_rate} onChange={(e) => set("commission_rate", e.target.value)} className="bg-muted/50" /></div>
            <div><Label className="text-xs">Repasse ao Vendedor (%)</Label><Input type="number" step="0.01" value={form.passthrough_rate} onChange={(e) => set("passthrough_rate", e.target.value)} className="bg-muted/50" /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label className="text-xs">Franquia</Label><Input value={form.deductible} onChange={(e) => set("deductible", e.target.value)} className="bg-muted/50" /></div>
            <div><Label className="text-xs">Nº Parcelas</Label><Input type="number" value={form.installments_count} onChange={(e) => set("installments_count", e.target.value)} className="bg-muted/50" /></div>
            <div><Label className="text-xs">Valor Parcela (R$)</Label><CurrencyInput value={form.installment_value} onChange={(v) => set("installment_value", v)} className="bg-muted/50" /></div>
          </div>
          <div><Label className="text-xs">Validade</Label><Input type="date" value={form.validity_date} onChange={(e) => set("validity_date", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Coberturas</Label><Textarea value={form.coverages} onChange={(e) => set("coverages", e.target.value)} rows={2} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Assistências</Label><Textarea value={form.assistances} onChange={(e) => set("assistances", e.target.value)} rows={2} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Observações</Label><Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className="bg-muted/50" /></div>
          <div>
            <Label className="text-xs">PDF(s) da Proposta</Label>
            <label className="mt-1 flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
              <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar PDF(s)"}</span>
              <input type="file" accept=".pdf" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
            {(form.pdf_urls || []).length > 0 && (
              <div className="mt-2 space-y-1">
                {form.pdf_urls.map((d, i) => (
                  <div key={i} className="flex items-center justify-between text-xs bg-muted/30 rounded-md px-2 py-1.5">
                    <a href={d.url} target="_blank" rel="noreferrer" className="text-primary truncate" title={d.name}>{d.name}</a>
                    <button type="button" onClick={() => removeDoc(d)} className="text-muted-foreground hover:text-destructive">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.recommended} onChange={(e) => set("recommended", e.target.checked)} />
            Proposta recomendada
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || uploading} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : (editing ? "Atualizar Proposta" : "Salvar Proposta")}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}