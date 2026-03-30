import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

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
  premium_estimate: "", status: "draft", notes: "",
};

export default function QuoteFormDialog({ open, onOpenChange, quote, onSave }) {
  const [form, setForm] = useState(emptyQuote);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(quote ? { ...emptyQuote, ...quote, premium_estimate: quote.premium_estimate?.toString() || "" } : emptyQuote);
  }, [quote, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave({ ...form, premium_estimate: parseFloat(form.premium_estimate) || 0 });
    setSaving(false);
    onOpenChange(false);
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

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
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}