import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";

const empty = { type: "", client_name: "", notes: "" };

export default function RequestQuoteDialog({ open, onOpenChange, onSave }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [lines, setLines] = useState([]);

  useEffect(() => {
    if (open) {
      base44.entities.InsuranceLine.filter({ active: true }, "name").then((data) => {
        setLines(data);
        setForm((f) => ({ ...f, type: f.type || data[0]?.name || "" }));
      });
    }
  }, [open]);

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
              <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar ramo" /></SelectTrigger>
              <SelectContent>
                {lines.map((l) => <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
            {lines.length === 0 && (
              <p className="text-[11px] text-muted-foreground mt-1">Nenhum ramo cadastrado. Peça a um administrador para cadastrar em "Ramos de Seguro".</p>
            )}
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
            <Button type="submit" disabled={saving || !form.type} className="bg-primary text-primary-foreground">
              {saving ? "Enviando..." : "Enviar Solicitação"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}