import { useState } from "react";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getUserDisplayName } from "@/lib/userDisplay";
import { STAGE_PHASES, stageLabel } from "@/lib/crmStageMap";
import { channelLabels, resultLabels } from "@/lib/crmWorkspace";

const CLOSED = ["perdido", "lost", "won"];
const stageOptions = STAGE_PHASES.flatMap((p) => p.stages.map((s) => ({ value: s, label: stageLabel(s), phase: p.label })));

// Atualização rápida do acompanhamento dentro da ficha. Registra o que
// aconteceu, a etapa em que a oportunidade ficou, a próxima ação e quem
// definiu o retorno. "Sem resposta" não avança a etapa nem encerra.
export default function CrmContatoInline({ opp, onSaved }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [channel, setChannel] = useState("ligacao");
  const [result, setResult] = useState("realizado");
  const [returnKind, setReturnKind] = useState("");
  const [notes, setNotes] = useState("");
  const [stage, setStage] = useState(opp?.stage || "lead");
  const [nextFollowup, setNextFollowup] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [saving, setSaving] = useState(false);

  const isClosed = CLOSED.includes(opp?.stage);
  const active = !isClosed;
  const successResult = ["realizado", "outro_contato"].includes(result);
  const canSave = notes.trim() && (isClosed || (nextFollowup && nextAction.trim())) && (!active || !successResult || returnKind);

  const handleSave = async () => {
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const me = await base44.auth.me().catch(() => null);
      const displayName = me ? getUserDisplayName(me) : "";
      let contactNumber = null, contactCode = "";
      try {
        const res = await base44.functions.invoke("nextContactNumber", {});
        contactNumber = res?.data?.contact_number || null;
        contactCode = res?.data?.contact_code || "";
      } catch (_e) {}
      const latest = await base44.entities.CRMOpportunity.get(opp.id);
      const history = [...(latest?.contact_history || [])];
      history.push({
        contact_number: contactNumber,
        contact_code: contactCode,
        recorded_at: now,
        date: now.slice(0, 10),
        channel,
        result,
        return_kind: returnKind || undefined,
        notes,
        next_followup: nextFollowup || undefined,
        next_action: nextAction || undefined,
        user_name: displayName,
      });
      const patch = {
        last_contact: now,
        next_followup: nextFollowup || null,
        next_action: nextAction || undefined,
        last_movement_at: now,
        conversation_notes: notes,
        contact_channel: channel,
        contact_result: result,
        return_kind: returnKind || undefined,
        contact_history: history,
        stage, // etapa em que a oportunidade ficou (escolhida pelo vendedor)
      };
      if (nextFollowup) patch.agenda_concluded = false;
      await base44.entities.CRMOpportunity.update(opp.id, patch);
      await base44.entities.Task.create({
        title: `Contato com ${opp.client_name}`,
        description: notes,
        stage: "contact",
        opportunity_id: opp.id,
        client_id: opp.client_id || "",
        client_name: opp.client_name || "",
        product: opp.product || undefined,
        assignee_email: me?.email || "",
        assignee_name: displayName,
        reseller_id: me?.reseller_id || "",
        due_date: nextFollowup || undefined,
        notes,
        completed: true,
        completed_at: now,
      });
      qc.invalidateQueries({ queryKey: ["crm-history-tasks", opp.id] });
      setNotes(""); setNextFollowup(""); setNextAction(""); setReturnKind("");
      toast({ title: "Contato registrado", description: "O histórico foi atualizado nesta tela." });
      if (onSaved) onSaved();
    } catch (err) {
      toast({ title: "Erro ao registrar contato", description: err?.message || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5 space-y-3">
      <div className="flex items-center gap-2">
        <Phone className="h-4 w-4 text-primary" />
        <h2 className="font-heading font-semibold">Registrar contato / atualização</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Canal</Label>
          <Select value={channel} onValueChange={setChannel}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(channelLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Resultado</Label>
          <Select value={result} onValueChange={setResult}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(resultLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Em que etapa ficou? <span className="text-destructive">*</span></Label>
          <Select value={stage} onValueChange={setStage}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{stageOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        {active && successResult && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Quem definiu o retorno? <span className="text-destructive">*</span></Label>
            <Select value={returnKind} onValueChange={setReturnKind}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="combinado">Combinado com o segurado</SelectItem>
                <SelectItem value="proprio">Agendado pelo vendedor</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div>
        <Label className="text-xs text-muted-foreground">O que aconteceu / resumo</Label>
        <Textarea autoFocus value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Detalhe como foi o contato/conversa com o cliente" rows={3} />
      </div>

      {active && (
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <Label className="text-xs text-muted-foreground">Próximo retorno <span className="text-destructive">*</span></Label>
            <Input type="date" value={nextFollowup} onChange={(e) => setNextFollowup(e.target.value)} className="w-44" />
          </div>
          <div className="flex-1 min-w-[200px]">
            <Label className="text-xs text-muted-foreground">Próxima ação <span className="text-destructive">*</span></Label>
            <Input value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="Ex.: Enviar proposta, retornar ligação..." />
          </div>
        </div>
      )}

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving || !canSave}>{saving ? "Salvando…" : "Registrar contato"}</Button>
      </div>
      {result === "sem_resposta" && <p className="text-[11px] text-muted-foreground">“Sem resposta” não avança a etapa nem encerra o negócio automaticamente.</p>}
    </section>
  );
}