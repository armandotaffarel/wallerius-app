import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import { Upload, FileText, X, Loader2 } from "lucide-react";

const types = [
  { value: "rural", label: "Rural / Agrícola" },
  { value: "auto", label: "Auto" },
  { value: "patrimonial", label: "Patrimonial" },
  { value: "life", label: "Vida em Grupo" },
  { value: "fleet", label: "Frota" },
  { value: "equipment", label: "Equipamentos" },
  { value: "liability", label: "RC Geral" },
  { value: "corporate", label: "Riscos Corporativos" },
  { value: "other", label: "Outros" },
];

const insurers = ["Brasilseg", "Mapfre", "Swiss Re", "Fairfax", "Essor", "Sancor", "Sompo", "Allianz", "Tokio Marine", "Porto Seguro"];

const emptyQuote = {
  type: "rural", client_name: "", insurer: "",
  premium_estimate: "", status: "draft", notes: "", documents: [],
};

export default function QuoteFormDialog({ open, onOpenChange, quote, onSave }) {
  const [form, setForm] = useState(emptyQuote);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    setForm(quote
      ? { ...emptyQuote, ...quote, premium_estimate: quote.premium_estimate?.toString() || "", documents: quote.documents || [] }
      : emptyQuote
    );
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

  const removeDoc = (idx) => {
    set("documents", form.documents.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave({ ...form, premium_estimate: parseFloat(form.premium_estimate) || 0 });
    setSaving(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{quote ? "Editar Cotação" : "Nova Cotação"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Tipo de Seguro *</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {types.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Rascunho</SelectItem>
                  <SelectItem value="pending">Pendente</SelectItem>
                  <SelectItem value="quoted">Cotada</SelectItem>
                  <SelectItem value="approved">Aprovada</SelectItem>
                  <SelectItem value="rejected">Rejeitada</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Nome do Cliente</Label>
            <Input value={form.client_name} onChange={(e) => set("client_name", e.target.value)} className="bg-muted/50" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Seguradora</Label>
              <Select value={form.insurer} onValueChange={(v) => set("insurer", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {insurers.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Prêmio Estimado (R$)</Label>
              <Input type="number" step="0.01" value={form.premium_estimate} onChange={(e) => set("premium_estimate", e.target.value)} className="bg-muted/50" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Observações</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3} className="bg-muted/50" />
          </div>

          {/* PDF Upload */}
          <div>
            <Label className="text-xs">Documentos / Proposta (PDF)</Label>
            <div className="mt-1 space-y-2">
              {form.documents?.map((doc, i) => (
                <div key={i} className="flex items-center gap-2 bg-muted/30 rounded-lg px-3 py-2 border border-border/50">
                  <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                  <a href={doc} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline truncate flex-1">
                    Documento {i + 1}
                  </a>
                  <button type="button" onClick={() => removeDoc(i)} className="text-muted-foreground hover:text-destructive">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <label className="flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20 transition-colors">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
                <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar proposta ou documento"}</span>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={handleFileUpload} disabled={uploading} />
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || uploading} className="bg-primary text-primary-foreground">
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}