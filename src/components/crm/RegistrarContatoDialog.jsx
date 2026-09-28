import { useState, useEffect } from "react";
import { Phone } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";

// Registro de contato INLINE: abre sobre a tela do CRM, sem navegar para fora.
// Cria uma Tarefa vinculada à oportunidade (aparece em Atividades e na linha do
// tempo) e atualiza last_contact/next_followup da oportunidade.
export default function RegistrarContatoDialog({ open, onOpenChange, opp, user, onReload }) {
  const { toast } = useToast();
  const [notes, setNotes] = useState("");
  const [nextFollowup, setNextFollowup] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setNotes("");
      setNextFollowup("");
    }
  }, [open, opp?.id]);

  if (!opp) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const me = user || (await base44.auth.me().catch(() => null));
      const displayName = me ? getUserDisplayName(me) : "";
      // Número sequencial único deste contato (distinto do nº do processo de cotação)
      let contactNumber = null, contactCode = "";
      try {
        const res = await base44.functions.invoke("nextContactNumber", {});
        contactNumber = res?.data?.contact_number || null;
        contactCode = res?.data?.contact_code || "";
      } catch (_e) { /* falha da numeração não bloqueia o registro do contato */ }
      const latest = await base44.entities.CRMOpportunity.get(opp.id);
      const history = [...(latest?.contact_history || [])];
      history.push({ contact_number: contactNumber, contact_code: contactCode, recorded_at: now, date: now.slice(0, 10), channel: "ligacao", result: "realizado", notes: notes || "", user_name: displayName });
      const update = {
        last_contact: now,
        next_followup: nextFollowup || null,
        last_movement_at: now,
        conversation_notes: notes || "",
        contact_history: history,
      };
      await base44.entities.CRMOpportunity.update(opp.id, update);
      await base44.entities.Task.create({
        title: `Contato com ${opp.client_name}`,
        description: notes || "",
        stage: "contact",
        opportunity_id: opp.id,
        client_id: opp.client_id || "",
        client_name: opp.client_name || "",
        product: opp.product || undefined,
        assignee_email: me?.email || "",
        assignee_name: displayName,
        reseller_id: me?.reseller_id || "",
        due_date: nextFollowup || undefined,
        notes: notes || "",
        completed: true,
        completed_at: now,
      });
      toast({ title: "Contato registrado", description: "O histórico foi atualizado nesta tela." });
      onOpenChange(false);
      if (onReload) onReload();
    } catch (err) {
      toast({ title: "Erro ao registrar contato", description: err?.message || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-primary" /> Registrar contato
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground">Cliente</Label>
            <p className="text-sm font-medium">{opp.client_name}</p>
          </div>
          <div>
            <Label className="text-xs">Como foi o contato / anotações</Label>
            <Textarea
              autoFocus
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhe como foi o contato/conversa com o cliente"
              rows={4}
            />
          </div>
          <div>
            <Label className="text-xs">Próximo retorno (opcional)</Label>
            <Input type="date" value={nextFollowup} onChange={(e) => setNextFollowup(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving || !notes.trim()}>
            {saving ? "Salvando..." : "Registrar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}