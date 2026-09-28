import { useState, useEffect } from "react";
import { Loader2, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/lib/userDisplay";

// Dialog de mudança de estágio da tarefa com observação OBRIGATÓRIA.
// Toda transição de status passa por aqui — a observação é registrada como
// comentário no histórico da tarefa, garantindo rastreabilidade de quem moveu,
// quando, para qual estágio e por quê.
const STAGES = [
  { id: "prospecting", label: "Prospecção" },
  { id: "contact", label: "Contato Realizado" },
  { id: "negotiating", label: "Em Negociação" },
  { id: "proposal", label: "Proposta Enviada" },
  { id: "closed_won", label: "Fechado ✅" },
  { id: "closed_lost", label: "Perdido ❌" },
];

const STAGE_LABEL = (id) => STAGES.find((s) => s.id === id)?.label || id || "—";

export default function TaskStatusChangeDialog({ open, onOpenChange, task, customStages = [], onConfirm, user }) {
  const [newStage, setNewStage] = useState("");
  const [observation, setObservation] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && task) {
      setNewStage(task.stage || "prospecting");
      setObservation("");
    }
  }, [open, task]);

  if (!task) return null;

  const allStages = [...STAGES, ...customStages.map((cs) => ({ id: cs.id, label: cs.label }))];
  const stageChanged = newStage !== task.stage;
  const canConfirm = stageChanged && observation.trim().length >= 3 && !saving;

  const handleConfirm = async () => {
    if (!canConfirm) return;
    setSaving(true);
    try {
      const fromLabel = STAGE_LABEL(task.stage);
      const toLabel = STAGE_LABEL(newStage);
      // Registra a observação como comentário no histórico da tarefa.
      const note = `Movimentação de estágio: ${fromLabel} → ${toLabel}.\n${observation.trim()}`;
      await base44.entities.TaskComment.create({
        task_id: task.id,
        text: note,
        user_email: user?.email || "",
        user_name: getUserDisplayName(user),
        reseller_id: user?.reseller_id || "",
      });
      await onConfirm({ stage: newStage });
      setSaving(false);
      onOpenChange(false);
    } catch {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            <ArrowRight className="h-4 w-4 text-primary" /> Mover tarefa
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/20 p-3">
            <p className="text-sm font-medium text-foreground">{task.title}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {task.client_name ? `${task.client_name} · ` : ""}Estágio atual: {STAGE_LABEL(task.stage)}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Novo estágio *</Label>
            <Select value={newStage} onValueChange={setNewStage}>
              <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
              <SelectContent>
                {allStages.map((s) => (
                  <SelectItem key={s.id} value={s.id} disabled={s.id === task.stage}>{s.label}{s.id === task.stage ? " (atual)" : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium">Observação da movimentação *</Label>
            <Textarea
              value={observation}
              onChange={(e) => setObservation(e.target.value)}
              rows={4}
              placeholder="Descreva o motivo da mudança de status, o que foi feito e o próximo passo..."
              className="text-sm"
            />
            <p className="text-[11px] text-muted-foreground">A observação fica registrada no histórico da tarefa para rastreabilidade.</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!canConfirm} onClick={handleConfirm} className="bg-primary text-primary-foreground gap-1.5">
            {saving ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando…</> : <>Confirmar movimentação</>}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}