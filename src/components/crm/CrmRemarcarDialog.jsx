import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarClock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// Remarcação rápida — altera a data de retorno (opportunity) ou a data do
// compromisso (task) sem abrir o formulário completo. Usado na lista de
// prospects, na ficha e na agenda.
export default function CrmRemarcarDialog({ open, onOpenChange, target, onSaved }) {
  const { toast } = useToast();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !target) return;
    const base = (target.current_date || "").slice(0, 10);
    setDate(base);
    setTime((target.current_date || "").slice(11, 16) || "");
    setMotivo("");
  }, [open, target]);

  if (!target) return null;

  const handleSave = async () => {
    if (!date) { toast({ title: "Informe a nova data", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const value = time ? `${date}T${time}:00` : date;
      if (target.type === "opportunity") {
        await base44.entities.CRMOpportunity.update(target.id, { next_followup: value, next_followup_time: time || null });
      } else {
        // Preserva a data anterior e o motivo no histórico de remarcação.
        const me = await base44.auth.me().catch(() => null);
        const latest = await base44.entities.Task.get(target.id);
        const hist = [...(latest?.reschedule_history || []), { from_date: (latest?.due_date || "").slice(0, 10), to_date: date, reason: motivo.trim(), at: new Date().toISOString(), user_name: me?.full_name || me?.email || "" }];
        await base44.entities.Task.update(target.id, { due_date: value, reschedule_history: hist });
      }
      toast({ title: "Data remarcada", description: target.type === "opportunity" ? "Próximo retorno atualizado." : "Compromisso remarcado." });
      onSaved?.(target.id, value);
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Erro ao remarcar", description: e?.message || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-primary" /> Remarcar</DialogTitle>
          <DialogDescription>
            {target.type === "opportunity" ? "Atualize a data do próximo retorno do prospect." : "Atualize a data do compromisso."}
            {target.client_name ? ` ${target.client_name}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label>Nova data</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          {target.type === "task" && (
            <div className="space-y-1.5">
              <Label>Horário (opcional)</Label>
              <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label>Motivo da remarcação {target.type === "task" ? "" : "(opcional)"}</Label>
            <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: Cliente remarcou, conflito de agenda..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Salvando..." : "Confirmar remarcação"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}