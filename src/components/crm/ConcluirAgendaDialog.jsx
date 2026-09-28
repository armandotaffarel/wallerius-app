import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getUserDisplayName } from "@/lib/userDisplay";

// Concluir agenda: registra uma observação obrigatória do atendimento/retorno e
// remove a oportunidade da fila de agenda (limpa next_followup/next_action).
export default function ConcluirAgendaDialog({ open, opp, user, onOpenChange }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [obs, setObs] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => { setObs(""); setSaving(false); };

  const handleSave = async () => {
    if (!obs.trim()) return;
    setSaving(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const now = new Date().toISOString();
      const history = Array.isArray(opp?.contact_history) ? [...opp.contact_history] : [];
      history.push({
        recorded_at: now,
        date: today,
        channel: opp?.contact_channel || "",
        result: "realizado",
        kind: "agenda_concluida",
        notes: obs.trim(),
        user_name: getUserDisplayName(user),
      });
      await base44.entities.CRMOpportunity.update(opp.id, {
        contact_history: history,
        last_contact: today,
        next_followup: "",
        next_followup_time: "",
        next_action: "",
        agenda_concluded: true,
      });
      await Promise.all(["crm-records", "crm-count", "crm-dashboard"].map((key) => qc.invalidateQueries({ queryKey: [key] })));
      toast({ title: "Agenda concluída" });
      onOpenChange(false);
      reset();
    } catch (e) {
      toast({ title: "Erro ao concluir agenda", description: e?.message || "Tente novamente.", variant: "destructive" });
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Concluir agenda</DialogTitle>
          <DialogDescription>
            Registre uma observação sobre o atendimento de {opp?.client_name || "o cliente"}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="obs-agenda">Observação *</Label>
          <Textarea
            id="obs-agenda"
            rows={4}
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            placeholder="Como foi o atendimento/retorno?"
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving || !obs.trim()}>{saving ? "Salvando…" : "Concluir"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}