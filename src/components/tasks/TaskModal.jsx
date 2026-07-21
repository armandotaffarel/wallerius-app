import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import TaskCommentsPanel from "./TaskCommentsPanel";

const STAGES = [
  { id: "prospecting", label: "Prospecção" },
  { id: "contact", label: "Contato Realizado" },
  { id: "negotiating", label: "Em Negociação" },
  { id: "proposal", label: "Proposta Enviada" },
  { id: "closed_won", label: "Fechado ✅" },
  { id: "closed_lost", label: "Perdido ❌" },
];

const PRODUCTS = [
  { id: "rural", label: "Rural" }, { id: "equipment", label: "Equipamentos" },
  { id: "patrimonial", label: "Patrimonial" }, { id: "fleet", label: "Frota" },
  { id: "life", label: "Vida" }, { id: "auto", label: "Auto" },
  { id: "liability", label: "RC Geral" }, { id: "corporate", label: "Empresarial" },
  { id: "other", label: "Outros" },
];

const DEFAULT = { title: "", description: "", stage: "prospecting", client_name: "", client_phone: "", product: "", estimated_premium: "", priority: "medium", due_date: "", return_date: "", notes: "" };

export default function TaskModal({ open, onOpenChange, task, onSave, user }) {
  const [form, setForm] = useState(DEFAULT);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(task ? { ...DEFAULT, ...task, estimated_premium: task.estimated_premium || "" } : DEFAULT);
  }, [task, open]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave({ ...form, estimated_premium: form.estimated_premium ? Number(form.estimated_premium) : 0 });
    setSaving(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{task ? "Editar Tarefa" : "Nova Tarefa"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>Título *</Label>
            <Input value={form.title} onChange={e => set("title", e.target.value)} required placeholder="Ex: Cotação seguro rural - João Silva" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Coluna</Label>
              <Select value={form.stage} onValueChange={v => set("stage", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAGES.map(s => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Prioridade</Label>
              <Select value={form.priority} onValueChange={v => set("priority", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Baixa</SelectItem>
                  <SelectItem value="medium">Média</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Nome do Cliente</Label>
              <Input value={form.client_name} onChange={e => set("client_name", e.target.value)} placeholder="Nome do cliente" />
            </div>
            <div>
              <Label>Telefone</Label>
              <Input value={form.client_phone} onChange={e => set("client_phone", e.target.value)} placeholder="(00) 00000-0000" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Produto</Label>
              <Select value={form.product} onValueChange={v => set("product", v)}>
                <SelectTrigger><SelectValue placeholder="Selecionar..." /></SelectTrigger>
                <SelectContent>
                  {PRODUCTS.map(p => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Prêmio Estimado (R$)</Label>
              <Input type="number" value={form.estimated_premium} onChange={e => set("estimated_premium", e.target.value)} placeholder="0,00" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Data Limite</Label>
              <Input type="date" value={form.due_date ? form.due_date.split("T")[0] : ""} onChange={e => set("due_date", e.target.value)} />
            </div>
            <div>
              <Label>Data de Retorno (opcional)</Label>
              <Input type="date" value={form.return_date ? form.return_date.split("T")[0] : ""} onChange={e => set("return_date", e.target.value)} />
            </div>
          </div>

          <div>
            <Label>Descrição / Observações</Label>
            <Textarea value={form.notes} onChange={e => set("notes", e.target.value)} placeholder="Detalhes da oportunidade..." rows={3} />
          </div>

          {task && <TaskCommentsPanel taskId={task.id} user={user} />}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? "Salvando..." : task ? "Salvar" : "Criar Tarefa"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}