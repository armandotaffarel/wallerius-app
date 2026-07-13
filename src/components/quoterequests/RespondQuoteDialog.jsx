import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import { Upload, FileText, X, Loader2 } from "lucide-react";
import CurrencyInput from "../shared/CurrencyInput";

const INSURERS = ["Brasilseg", "Mapfre", "Swiss Re", "Fairfax", "Essor", "Sancor", "Sompo", "Allianz", "Tokio Marine", "Porto Seguro"];

export default function RespondQuoteDialog({ open, onOpenChange, quote, onSave }) {
  const [form, setForm] = useState({ insurer: "", net_premium: 0, total_premium: 0, commission_rate_worked: "", notes: "", documents: [] });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (quote) {
      setForm({
        insurer: quote.insurer || "",
        net_premium: quote.net_premium || 0,
        total_premium: quote.total_premium || 0,
        commission_rate_worked: quote.commission_rate_worked?.toString() || "",
        notes: quote.notes || "",
        documents: quote.documents || [],
      });
    }
  }, [quote, open]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    set("documents", [...(form.documents || []), file_url]);
    setUploading(false);
  };

  const removeDoc = (idx) => set("documents", form.documents.filter((_, i) => i !== idx));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const rate = parseFloat(form.commission_rate_worked) || 0;
    await onSave(quote.id, {
      ...form,
      commission_rate_worked: rate,
      worked_commission: (form.net_premium || 0) * (rate / 100),
      premium_estimate: form.total_premium || 0,
      status: "quoted",
    });
    setSaving(false);
    onOpenChange(false);
  };

  if (!quote) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">Responder Cotação — {quote.client_name}</DialogTitle>
        </DialogHeader>

        <div className="bg-muted/30 border border-border rounded-lg p-3 text-xs space-y-1">
          <p><span className="text-muted-foreground">Cliente: </span><span className="text-foreground font-medium">{quote.client_name}</span></p>
          <p><span className="text-muted-foreground">Ramo: </span><span className="text-foreground font-medium capitalize">{quote.type}</span></p>
          <p><span className="text-muted-foreground">Vendedor: </span><span className="text-foreground font-medium">{quote.salesperson_email || "-"}</span></p>
          {quote.notes && <p className="pt-1 border-t border-border/50 mt-1"><span className="text-muted-foreground">Detalhes: </span>{quote.notes}</p>}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Seguradora *</Label>
              <Select value={form.insurer} onValueChange={(v) => set("insurer", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {INSURERS.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">Prêmio Líquido (R$) *</Label>
              <CurrencyInput required value={form.net_premium} onChange={(v) => set("net_premium", v)} className="bg-muted/50" placeholder="R$ 0,00" />
            </div>
            <div>
              <Label className="text-xs">Prêmio Total (R$) *</Label>
              <CurrencyInput required value={form.total_premium} onChange={(v) => set("total_premium", v)} className="bg-muted/50" placeholder="R$ 0,00" />
            </div>
            <div>
              <Label className="text-xs">Comissão Trabalhada na Proposta (%) *</Label>
              <Input required type="number" step="0.01" value={form.commission_rate_worked} onChange={(e) => set("commission_rate_worked", e.target.value)} className="bg-muted/50" placeholder="Ex: 20" />
            </div>
          </div>
          {form.net_premium > 0 && form.commission_rate_worked && (
            <p className="text-xs text-muted-foreground -mt-2">
              Comissão calculada: <span className="font-semibold text-foreground">R$ {((form.net_premium || 0) * (parseFloat(form.commission_rate_worked) / 100)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </p>
          )}
          <div>
            <Label className="text-xs">Observações da cotação</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3} className="bg-muted/50" />
          </div>

          <div>
            <Label className="text-xs">Proposta (PDF)</Label>
            <div className="mt-1 space-y-2">
              {form.documents?.map((doc, i) => (
                <div key={i} className="flex items-center gap-2 bg-muted/30 rounded-lg px-3 py-2 border border-border/50">
                  <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                  <a href={doc} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline truncate flex-1">Documento {i + 1}</a>
                  <button type="button" onClick={() => removeDoc(i)} className="text-muted-foreground hover:text-destructive">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <label className="flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20 transition-colors">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
                <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar proposta da seguradora"}</span>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={handleFileUpload} disabled={uploading} />
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || uploading} className="bg-primary text-primary-foreground">
              {saving ? "Enviando..." : "Enviar Cotação ao Vendedor"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}