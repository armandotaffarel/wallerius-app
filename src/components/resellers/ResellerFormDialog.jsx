import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";

const emptyReseller = {
  name: "", cnpj: "", contact_name: "", email: "", phone: "",
  city: "", state: "", status: "active", monthly_target: "", commission_rate: "",
};

export default function ResellerFormDialog({ open, onOpenChange, reseller, onSave }) {
  const [form, setForm] = useState(emptyReseller);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(reseller ? { ...emptyReseller, ...reseller, monthly_target: reseller.monthly_target?.toString() || "" } : emptyReseller);
  }, [reseller, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave({ ...form, monthly_target: parseFloat(form.monthly_target) || 0, commission_rate: parseFloat(form.commission_rate) || 0 });
    setSaving(false);
    onOpenChange(false);
  };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{reseller ? "Editar Revenda" : "Nova Revenda"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label className="text-xs">Nome da Revenda *</Label>
            <Input value={form.name} onChange={(e) => set("name", e.target.value)} required className="bg-muted/50" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">CNPJ *</Label>
              <Input value={form.cnpj} onChange={(e) => set("cnpj", e.target.value)} required className="bg-muted/50 font-mono" />
            </div>
            <div>
              <Label className="text-xs">Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Ativa</SelectItem>
                  <SelectItem value="inactive">Inativa</SelectItem>
                  <SelectItem value="pending">Pendente</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Responsável</Label>
            <Input value={form.contact_name} onChange={(e) => set("contact_name", e.target.value)} className="bg-muted/50" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">E-mail</Label>
              <Input value={form.email} onChange={(e) => set("email", e.target.value)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Telefone</Label>
              <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} className="bg-muted/50" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Cidade</Label>
              <Input value={form.city} onChange={(e) => set("city", e.target.value)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">UF</Label>
              <Input value={form.state} onChange={(e) => set("state", e.target.value)} maxLength={2} className="bg-muted/50" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Meta Mensal (R$)</Label>
              <CurrencyInput value={form.monthly_target} onChange={(v) => set("monthly_target", v)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Comissão (%)</Label>
              <Input type="number" step="0.1" value={form.commission_rate} onChange={(e) => set("commission_rate", e.target.value)} className="bg-muted/50" />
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