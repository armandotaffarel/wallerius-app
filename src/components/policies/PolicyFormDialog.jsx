import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const insurers = ["Brasilseg", "Mapfre", "Swiss Re", "Fairfax", "Essor", "Sancor", "Sompo", "Allianz", "Tokio Marine", "Porto Seguro"];
const lines = ["Rural / Agrícola", "Patrimonial", "Auto / Frota", "Vida em Grupo", "Equipamentos", "RC Geral", "Riscos Corporativos", "Pivô de Irrigação", "Máquinas Agrícolas"];

const emptyPolicy = {
  policy_number: "", insurer: "", insurance_line: "", premium: "",
  start_date: "", end_date: "", client_name: "", status: "active",
  commission_rate: "", commission_value: "",
};

export default function PolicyFormDialog({ open, onOpenChange, policy, onSave }) {
  const [form, setForm] = useState(emptyPolicy);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(policy ? { ...emptyPolicy, ...policy, premium: policy.premium?.toString() || "" } : emptyPolicy);
  }, [policy, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave({ ...form, premium: parseFloat(form.premium) || 0 });
    setSaving(false);
    onOpenChange(false);
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{policy ? "Editar Apólice" : "Nova Apólice"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Nº Apólice *</Label>
              <Input value={form.policy_number} onChange={(e) => set("policy_number", e.target.value)} required className="bg-muted/50 font-mono" />
            </div>
            <div>
              <Label className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Ativa</SelectItem>
                  <SelectItem value="pending">Pendente</SelectItem>
                  <SelectItem value="expired">Expirada</SelectItem>
                  <SelectItem value="cancelled">Cancelada</SelectItem>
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
              <Label className="text-xs">Seguradora *</Label>
              <Select value={form.insurer} onValueChange={(v) => set("insurer", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {insurers.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Ramo *</Label>
              <Select value={form.insurance_line} onValueChange={(v) => set("insurance_line", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>
                  {lines.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Prêmio (R$) *</Label>
            <Input type="number" step="0.01" value={form.premium} onChange={(e) => set("premium", e.target.value)} required className="bg-muted/50" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Início Vigência</Label>
              <Input type="date" value={form.start_date} onChange={(e) => set("start_date", e.target.value)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Fim Vigência</Label>
              <Input type="date" value={form.end_date} onChange={(e) => set("end_date", e.target.value)} className="bg-muted/50" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Comissão (%)</Label>
              <Input type="number" step="0.1" value={form.commission_rate} onChange={(e) => set("commission_rate", e.target.value)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Comissão (R$)</Label>
              <Input type="number" step="0.01" value={form.commission_value} onChange={(e) => set("commission_value", e.target.value)} className="bg-muted/50" />
            </div>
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