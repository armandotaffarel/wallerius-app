import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const TYPES = [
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

const empty = { type: "rural", client_name: "", notes: "" };

export default function RequestQuoteDialog({ open, onOpenChange, onSave }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave(form);
    setSaving(false);
    setForm(empty);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-heading">Solicitar Nova Cotação</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label className="text-xs">Ramo de Seguro *</Label>
            <Select value={form.type} onValueChange={(v) => set("type", v)}>
              <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Nome do Cliente *</Label>
            <Input required value={form.client_name} onChange={(e) => set("client_name", e.target.value)} className="bg-muted/50" />
          </div>
          <div>
            <Label className="text-xs">Detalhes para a cotação</Label>
            <Textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={4}
              placeholder="Descreva os riscos, bens, coberturas desejadas, valores estimados etc."
              className="bg-muted/50"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? "Enviando..." : "Enviar Solicitação"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}