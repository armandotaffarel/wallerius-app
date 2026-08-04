import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TIPOS = [
  { value: "industria", label: "Indústria" },
  { value: "parceiro_comercial", label: "Parceiro Comercial" },
  { value: "interno", label: "Interno" }
];

export default function GrupoFormDialog({ open, onOpenChange, grupo, onSave }) {
  const [form, setForm] = useState({ name: "", tipo: "parceiro_comercial", status: "ativo", observacoes: "" });

  useEffect(() => {
    if (open) {
      setForm({
        name: grupo?.name || "",
        tipo: grupo?.tipo || "parceiro_comercial",
        status: grupo?.status || "ativo",
        observacoes: grupo?.observacoes || ""
      });
    }
  }, [open, grupo]);

  const handleSave = () => {
    if (!form.name?.trim()) return;
    onSave({
      name: form.name.trim(),
      tipo: form.tipo,
      status: form.status,
      observacoes: form.observacoes?.trim() || ""
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{grupo ? "Editar Grupo" : "Novo Grupo"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="grp-name">Nome do grupo/parceiro</Label>
            <Input id="grp-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ex.: Ativa Agro" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ativo">Ativo</SelectItem>
                  <SelectItem value="inativo">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="grp-obs">Observações</Label>
            <Textarea id="grp-obs" value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} rows={3} placeholder="Notas internas (opcional)" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={!form.name?.trim()}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}