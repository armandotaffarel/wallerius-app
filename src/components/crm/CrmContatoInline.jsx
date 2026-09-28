import { useState } from "react";
import { Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getUserDisplayName } from "@/lib/userDisplay";

// Campo inline de registro de contato dentro do processo do cliente.
// Atualiza o histórico de contatos da oportunidade e cria uma Tarefa vinculada
// (aparece em Atividades e na linha do tempo). Usa numeração sequencial única.
export default function CrmContatoInline({ opp, onSaved }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [notes, setNotes] = useState("");
  const [nextFollowup, setNextFollowup] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const me = await base44.auth.me().catch(() => null);
      const displayName = me ? getUserDisplayName(me) : "";
      // Número sequencial único deste contato (distinto do nº do processo)
      let contactNumber = null, contactCode = "";
      try {
        const res = await base44.functions.invoke("nextContactNumber", {});
        contactNumber = res?.data?.contact_number || null;
        contactCode = res?.data?.contact_code || "";
      } catch (_e) { /* falha da numeração não bloqueia o registro */ }
      const latest = await base44.entities.CRMOpportunity.get(opp.id);
      const history = [...(latest?.contact_history || [])];
      history.push({ contact_number: contactNumber, contact_code: contactCode, recorded_at: now, date: now.slice(0, 10), channel: "ligacao", result: "realizado", notes, user_name: displayName });
      await base44.entities.CRMOpportunity.update(opp.id, {
        last_contact: now,
        next_followup: nextFollowup || null,
        last_movement_at: now,
        conversation_notes: notes,
        contact_history: history,
      });
      // Tarefa vinculada → aparece como atividade no processo do cliente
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
      setNotes("");
      setNextFollowup("");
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
        <h2 className="font-heading font-semibold">Registrar contato</h2>
      </div>
      <div>
        <Label className="text-xs text-muted-foreground">Como foi o contato / anotações</Label>
        <Textarea
          autoFocus
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Detalhe como foi o contato/conversa com o cliente"
          rows={3}
        />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <Label className="text-xs text-muted-foreground">Próximo retorno (opcional)</Label>
          <Input type="date" value={nextFollowup} onChange={(e) => setNextFollowup(e.target.value)} className="w-44" />
        </div>
        <Button onClick={handleSave} disabled={saving || !notes.trim()}>
          {saving ? "Salvando…" : "Registrar contato"}
        </Button>
      </div>
    </section>
  );
}