import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ResellerFormDialog({ open, onOpenChange, reseller, grupos, onSave }) {
  const [form, setForm] = useState({
    name: "", cnpj: "", status: "active",
    email: "", phone: "", city: "", state: "",
    contact_name: "", monthly_target: "", commission_rate: "",
    grupo_id: ""
  });

  useEffect(() => {
    if (open) {
      setForm({
        name: reseller?.name || "",
        cnpj: reseller?.cnpj || "",
        status: reseller?.status || "active",
        email: reseller?.email || "",
        phone: reseller?.phone || "",
        city: reseller?.city || "",
        state: reseller?.state || "",
        contact_name: reseller?.contact_name || "",
        monthly_target: reseller?.monthly_target ?? "",
        commission_rate: reseller?.commission_rate ?? "",
        grupo_id: reseller?.grupo_id || ""
      });
    }
  }, [open, reseller]);

  const handleSave = () => {
    if (!form.name?.trim() || !form.cnpj?.trim()) return;
    onSave({
      name: form.name.trim(),
      cnpj: form.cnpj.trim(),
      status: form.status,
      email: form.email || "",
      phone: form.phone || "",
      city: form.city || "",
      state: form.state || "",
      contact_name: form.contact_name || "",
      monthly_target: form.monthly_target === "" ? null : Number(form.monthly_target),
      commission_rate: form.commission_rate === "" ? null : Number(form.commission_rate),
      grupo_id: form.grupo_id || null
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{reseller ? "Editar Revenda" : "Nova Revenda"}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3 py-2">
          <div className="space-y-1.5 col-span-2">
            <Label>Nome</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>CNPJ</Label>
            <Input value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Ativa</SelectItem>
                <SelectItem value="inactive">Inativa</SelectItem>
                <SelectItem value="pending">Pendente</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 col-span-2">
            <Label>Grupo vinculado</Label>
            <Select value={form.grupo_id || "__none"} onValueChange={(v) => setForm({ ...form, grupo_id: v === "__none" ? "" : v })}>
              <SelectTrigger><SelectValue placeholder="Sem grupo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">— Sem grupo —</SelectItem>
                {grupos?.map((g) => <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label>Responsável</Label><Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>E-mail principal</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Telefone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Cidade</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Estado (UF)</Label><Input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Meta mensal (R$)</Label><Input type="number" value={form.monthly_target} onChange={(e) => setForm({ ...form, monthly_target: e.target.value })} /></div>
          <div className="space-y-1.5"><Label>Taxa de comissão (%)</Label><Input type="number" value={form.commission_rate} onChange={(e) => setForm({ ...form, commission_rate: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={!form.name?.trim() || !form.cnpj?.trim()}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}