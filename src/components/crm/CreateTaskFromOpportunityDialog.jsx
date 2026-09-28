import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { base44 } from '@/api/base44Client';

export default function CreateTaskFromOpportunityDialog({ open, onOpenChange, opp, user, onCreated }) {
  const [form, setForm] = useState({ title: '', due_date: '', priority: 'medium', notes: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && opp) {
      setForm({
        title: `Tarefa — ${opp.client_name}`,
        due_date: opp.next_followup || '',
        priority: 'medium',
        notes: '',
      });
    }
  }, [open, opp]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const task = await base44.entities.Task.create({
        title: form.title,
        stage: 'prospecting',
        client_name: opp.client_name,
        client_id: opp.client_id || '',
        opportunity_id: opp.id,
        product: opp.product || '',
        estimated_premium: opp.estimated_premium || 0,
        priority: form.priority,
        due_date: form.due_date || '',
        return_date: '',
        assignee_email: opp.salesperson_email || user?.email || '',
        assignee_name: opp.salesperson_name || '',
        reseller_id: opp.reseller_id || '',
        notes: form.notes || '',
      });
      onCreated?.(task);
      onOpenChange(false);
    } catch (err) {
      console.error('Erro ao criar tarefa:', err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Criar tarefa a partir da oportunidade</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            {opp?.client_name}{opp?.ramo ? ` · ${opp.ramo}` : ''}
          </div>
          <div>
            <Label>Título *</Label>
            <Input value={form.title} onChange={e => set('title', e.target.value)} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Data limite</Label>
              <Input type="date" value={form.due_date} onChange={e => set('due_date', e.target.value)} />
            </div>
            <div>
              <Label>Prioridade</Label>
              <Select value={form.priority} onValueChange={v => set('priority', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Baixa</SelectItem>
                  <SelectItem value="medium">Média</SelectItem>
                  <SelectItem value="high">Alta</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={3} placeholder="Detalhes da tarefa..." />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Criando…' : 'Criar tarefa'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}