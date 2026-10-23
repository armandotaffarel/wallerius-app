import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getUserDisplayName } from "@/lib/userDisplay";
import { channelLabels } from "@/lib/crmWorkspace";

const OUTCOMES = [
  { id: "conversa_realizada", label: "Conversa realizada", result: "realizado", channel: "ligacao" },
  { id: "visita_realizada", label: "Visita realizada", result: "realizado", channel: "presencial" },
  { id: "tentativa_sem_resposta", label: "Tentativa sem resposta", result: "sem_resposta", channel: "ligacao" },
  { id: "cliente_ausente", label: "Cliente ausente", result: "sem_resposta", channel: "presencial" },
  { id: "cancelamento", label: "Cancelamento", result: "recusado", channel: "ligacao" },
];

const NEXT_STEPS = [
  { id: "nova_reuniao", label: "Agendar nova reunião/contato" },
  { id: "aguardando_retorno_cliente", label: "Aguardando retorno do cliente" },
  { id: "sem_novo_contato", label: "Encerrar sem novo retorno" },
  { id: "outro", label: "Outro" },
];

// Registro do resultado do atendimento. Uma única confirmação atualiza a
// atividade (Task) e o histórico do lead (CRMOpportunity.contact_history),
// sem exigir que o vendedor registre a mesma informação em dois lugares.
// Reabrir uma atividade já concluída não duplica o histórico.
export default function ResultadoAtendimentoDialog({ open, onOpenChange, task, onSaved }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [outcome, setOutcome] = useState("conversa_realizada");
  const [summary, setSummary] = useState("");
  const [nextStep, setNextStep] = useState("nova_reuniao");
  const [nextDate, setNextDate] = useState("");
  const [nextNotes, setNextNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !task) return;
    setOutcome("conversa_realizada");
    setSummary(task.notes || "");
    setNextStep("nova_reuniao");
    setNextDate("");
    setNextNotes("");
  }, [open, task]);

  if (!open || !task) return null;
  const alreadyDone = !!task.completed;
  const encerrar = nextStep === "sem_novo_contato";
  const needDate = !encerrar && (nextStep === "nova_reuniao" || nextStep === "aguardando_retorno_cliente");
  const canSave = !alreadyDone && summary.trim() && (!needDate || nextDate);

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const me = await base44.auth.me().catch(() => null);
      const displayName = me ? getUserDisplayName(me) : "";
      const oc = OUTCOMES.find((o) => o.id === outcome) || OUTCOMES[0];
      // 1) Atualiza a atividade (Task)
      await base44.entities.Task.update(task.id, {
        completed: true,
        completed_at: now,
        notes: summary.trim(),
        attendance_outcome: outcome,
        next_step: nextStep,
        next_step_date: nextDate || undefined,
        next_step_notes: nextNotes || undefined,
      });
      // 2) Espelha no histórico do lead, sem duplicar (uma única confirmação)
      if (task.opportunity_id) {
        let contactNumber = null, contactCode = "";
        try {
          const res = await base44.functions.invoke("nextContactNumber", {});
          contactNumber = res?.data?.contact_number || null;
          contactCode = res?.data?.contact_code || "";
        } catch (_e) {}
        const latest = await base44.entities.CRMOpportunity.get(task.opportunity_id);
        const history = [...(latest?.contact_history || [])];
        history.push({
          contact_number: contactNumber,
          contact_code: contactCode,
          recorded_at: now,
          date: now.slice(0, 10),
          channel: task.attendance_channel || oc.channel,
          result: oc.result,
          notes: summary.trim(),
          next_followup: encerrar ? undefined : (nextDate || undefined),
          next_action: encerrar ? "Encerrado sem novo retorno" : (task.title || undefined),
          user_name: displayName,
        });
        const patch = {
          last_contact: now,
          conversation_notes: summary.trim(),
          contact_channel: task.attendance_channel || oc.channel,
          contact_result: oc.result,
          contact_history: history,
          last_movement_at: now,
        };
        if (!encerrar && nextDate) { patch.next_followup = nextDate; patch.agenda_concluded = false; }
        await base44.entities.CRMOpportunity.update(task.opportunity_id, patch);
      }
      qc.invalidateQueries({ queryKey: ["crm-history-tasks", task.opportunity_id] });
      toast({ title: "Atendimento registrado", description: "Atividade e histórico do lead atualizados em uma única confirmação." });
      onSaved?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Erro ao registrar", description: e?.message || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar atendimento</DialogTitle>
          <DialogDescription>
            {task.client_name ? task.client_name : "Atividade"} · {(task.due_date || "").slice(0, 10).split("-").reverse().join("/")}{task.due_date?.slice(11, 16) ? ` ${task.due_date.slice(11, 16)}` : " · Horário a combinar"}
            {task.opportunity_id && <Link to={`/crm?opportunity=${task.opportunity_id}`} className="block mt-1 text-xs text-primary hover:underline">Abrir cadastro do lead ↗</Link>}
          </DialogDescription>
        </DialogHeader>
        {alreadyDone ? (
          <p className="text-sm text-muted-foreground">Esta atividade já foi registrada. Reabrir pelo gestor permite corrigir sem duplicar o histórico.</p>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">O que aconteceu? *</Label>
              <Select value={outcome} onValueChange={setOutcome}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{OUTCOMES.map((o) => <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Resumo *</Label>
              <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} placeholder="Como foi o atendimento, decisões e pendências..." />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Próximo passo</Label>
                <Select value={nextStep} onValueChange={setNextStep}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{NEXT_STEPS.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {needDate && (
                <div className="space-y-1">
                  <Label className="text-xs text-muted-foreground">Data do próximo passo *</Label>
                  <Input type="date" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
                </div>
              )}
            </div>
            {!encerrar && (
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Observações do próximo passo</Label>
                <Textarea value={nextNotes} onChange={(e) => setNextNotes(e.target.value)} rows={2} placeholder="Opcional" />
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Fechar</Button>
          {!alreadyDone && <Button onClick={handleSave} disabled={saving || !canSave}>{saving ? "Salvando..." : "Registrar"}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}