import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { base44 } from "@/api/base44Client";
import { Upload, Loader2 } from "lucide-react";

const empty = {
  insurer: "", product: "", net_premium: 0, total_premium: 0, commission_rate: "", passthrough_rate: "",
  deductible: "", installments_count: "", installment_value: "", coverages: "", assistances: "",
  validity_date: "", notes: "", pdf_url: "", recommended: false,
};

export default function ProposalFormDialog({ open, onOpenChange, onSave }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    set("pdf_url", file_url);
    setUploading(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const rate = parseFloat(form.commission_rate) || 0;
    const passRate = parseFloat(form.passthrough_rate) || 0;
    await onSave({
      ...form,
      commission_rate: rate,
      commission_value: (form.net_premium || 0) * (rate / 100),
      passthrough_rate: passRate,
      passthrough_value: (form.net_premium || 0) * (passRate / 100),
      installments_count: form.installments_count ? parseInt(form.installments_count, 10) : null,
      installment_value: form.installment_value ? parseFloat(form.installment_value) : null,
    });
    setSaving(false);
    setForm(empty);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="font-heading">Adicionar Proposta</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Seguradora *</Label><Input required value={form.insurer} onChange={(e) => set("insurer", e.target.value)} className="bg-muted/50" /></div>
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
            <div><Label className="text-xs">Valor Parcela (R$)</Label><Input type="number" step="0.01" value={form.installment_value} onChange={(e) => set("installment_value", e.target.value)} className="bg-muted/50" /></div>
          </div>
          <div><Label className="text-xs">Validade</Label><Input type="date" value={form.validity_date} onChange={(e) => set("validity_date", e.target.value)} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Coberturas</Label><Textarea value={form.coverages} onChange={(e) => set("coverages", e.target.value)} rows={2} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Assistências</Label><Textarea value={form.assistances} onChange={(e) => set("assistances", e.target.value)} rows={2} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Observações</Label><Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className="bg-muted/50" /></div>
          <div>
            <Label className="text-xs">PDF da Proposta</Label>
            <label className="mt-1 flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20">
              {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
              <span className="text-xs text-muted-foreground">{form.pdf_url ? "PDF anexado" : uploading ? "Enviando..." : "Anexar PDF"}</span>
              <input type="file" accept=".pdf" className="hidden" onChange={handleUpload} disabled={uploading} />
            </label>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.recommended} onChange={(e) => set("recommended", e.target.checked)} />
            Proposta recomendada
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || uploading} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : "Salvar Proposta"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}