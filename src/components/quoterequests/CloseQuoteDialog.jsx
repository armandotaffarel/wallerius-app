import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { Upload, FileText, X, Loader2 } from "lucide-react";

const isVehicleLine = (type) => /auto|frota/i.test(type || "");

const empty = {
  insured_email: "",
  vehicle_document: "",
  payment_method: "",
  payment_details: "",
  due_day: "",
  closed_insurer: "",
  closed_type: "",
  closed_documents: [],
};

export default function CloseQuoteDialog({ open, onOpenChange, quote, onSave }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (quote && open) {
      setForm({
        insured_email: quote.insured_email || "",
        vehicle_document: quote.vehicle_document || "",
        payment_method: quote.payment_method || "",
        payment_details: quote.payment_details || "",
        due_day: quote.due_day?.toString() || "",
        closed_insurer: quote.closed_insurer || quote.insurer || "",
        closed_type: quote.closed_type || quote.type || "",
        closed_documents: quote.closed_documents || [],
      });
    }
  }, [quote, open]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    set("closed_documents", [...(form.closed_documents || []), file_url]);
    setUploading(false);
  };

  const removeDoc = (idx) => set("closed_documents", form.closed_documents.filter((_, i) => i !== idx));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave(quote.id, {
      ...form,
      due_day: form.due_day ? parseInt(form.due_day, 10) : null,
      status: "closed",
    });
    setSaving(false);
    onOpenChange(false);
  };

  if (!quote) return null;
  const showVehicleDoc = isVehicleLine(form.closed_type || quote.type);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">Fechar Negócio — {quote.client_name}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Seguradora Fechada *</Label>
              <Input required value={form.closed_insurer} onChange={(e) => set("closed_insurer", e.target.value)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Ramo Fechado *</Label>
              <Input required value={form.closed_type} onChange={(e) => set("closed_type", e.target.value)} className="bg-muted/50" />
            </div>
          </div>

          <div>
            <Label className="text-xs">E-mail do Segurado *</Label>
            <Input required type="email" value={form.insured_email} onChange={(e) => set("insured_email", e.target.value)} className="bg-muted/50" />
          </div>

          {showVehicleDoc && (
            <div>
              <Label className="text-xs">Documento do Veículo *</Label>
              <Input required value={form.vehicle_document} onChange={(e) => set("vehicle_document", e.target.value)} className="bg-muted/50" placeholder="Placa / Renavam / Chassi" />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Forma de Pagamento *</Label>
              <Select value={form.payment_method} onValueChange={(v) => set("payment_method", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="cartao">Cartão</SelectItem>
                  <SelectItem value="boleto">Boleto</SelectItem>
                  <SelectItem value="debito">Débito em Conta Corrente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Melhor Dia para Vencimento *</Label>
              <Input required type="number" min="1" max="31" value={form.due_day} onChange={(e) => set("due_day", e.target.value)} className="bg-muted/50" placeholder="Ex: 10" />
            </div>
          </div>

          <div>
            <Label className="text-xs">Dados da Forma de Pagamento *</Label>
            <Input required value={form.payment_details} onChange={(e) => set("payment_details", e.target.value)} className="bg-muted/50" placeholder="Cartão final XXXX / Banco e conta / etc." />
          </div>

          <div>
            <Label className="text-xs">Proposta Fechada (PDF)</Label>
            <div className="mt-1 space-y-2">
              {form.closed_documents?.map((doc, i) => (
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
                <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar proposta fechada"}</span>
                <input type="file" accept=".pdf,.png,.jpg,.jpeg" className="hidden" onChange={handleFileUpload} disabled={uploading} />
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || uploading} className="bg-primary text-primary-foreground">
              {saving ? "Salvando..." : "Registrar Fechamento"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}