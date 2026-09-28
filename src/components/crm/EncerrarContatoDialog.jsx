import { useState, useEffect } from "react";
import { XCircle, ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";

// Encerra o contato da oportunidade: registra o motivo (escrito) e, opcionalmente,
// agenda um novo contato para uma nova tentativa. Sem nova data, a oportunidade
// é marcada como perdida.
export default function EncerrarContatoDialog({ open, onOpenChange, opp, user, onReload }) {
  const { toast } = useToast();
  const [step, setStep] = useState(0);
  const [motivo, setMotivo] = useState("");
  const [agendarNovo, setAgendarNovo] = useState("nao");
  const [novaData, setNovaData] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStep(0);
      setMotivo("");
      setAgendarNovo("nao");
      setNovaData("");
    }
  }, [open, opp?.id]);

  if (!opp) return null;

  const today = new Date().toISOString().slice(0, 10);

  const handleSave = async () => {
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const me = user || (await base44.auth.me().catch(() => null));
      const displayName = me ? getUserDisplayName(me) : "";
      const latest = await base44.entities.CRMOpportunity.get(opp.id);
      const history = [...(latest?.contact_history || [])];
      const willReschedule = agendarNovo === "sim" && novaData;

      history.push({
        recorded_at: now,
        date: today,
        result: "recusado",
        notes: motivo,
        return_kind: willReschedule ? "combinado" : "",
        next_followup: willReschedule ? novaData : "",
        next_followup_time: "",
        next_action: willReschedule ? "Nova tentativa de contato" : "Contato encerrado",
        user_name: displayName,
      });

      const update = {
        contact_date: today,
        contact_result: "recusado",
        conversation_notes: motivo,
        contact_history: history,
        last_contact: `${today}T12:00:00-03:00`,
        last_movement_at: now,
      };

      if (willReschedule) {
        update.next_followup = `${novaData}T12:00:00-03:00`;
        update.next_action = "Nova tentativa de contato";
      } else {
        update.stage = "perdido";
        update.loss_reason = motivo;
        update.next_followup = null;
        update.next_action = "Contato encerrado";
      }

      await base44.entities.CRMOpportunity.update(opp.id, update);

      if (willReschedule) {
        await base44.entities.Task.create({
          title: `Nova tentativa — ${opp.client_name}`,
          description: `Contato anterior encerrado: ${motivo}`,
          stage: "contact",
          opportunity_id: opp.id,
          client_id: opp.client_id || "",
          client_name: opp.client_name || "",
          product: opp.product || undefined,
          assignee_email: me?.email || "",
          assignee_name: displayName,
          reseller_id: me?.reseller_id || "",
          due_date: novaData,
          notes: motivo,
        });
      }

      toast({
        title: willReschedule ? "Contato encerrado e nova tentativa agendada" : "Contato encerrado",
        description: willReschedule ? `Retorno em ${novaData.split("-").reverse().join("/")}` : "Oportunidade marcada como perdida.",
      });
      onOpenChange(false);
      if (onReload) onReload();
    } catch (err) {
      toast({ title: "Erro ao encerrar contato", description: err?.message || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const canAdvance = motivo.trim().length > 0;
  const canSave = agendarNovo === "sim" ? !!novaData : true;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <XCircle className="h-4 w-4 text-destructive" /> Encerrar contato
          </DialogTitle>
          <DialogDescription className="sr-only">Encerrar o contato da oportunidade {opp.client_name}</DialogDescription>
        </DialogHeader>

        {step === 0 ? (
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground">Cliente</Label>
              <p className="text-sm font-medium">{opp.client_name}</p>
            </div>
            <div>
              <Label className="text-xs">Motivo do encerramento *</Label>
              <Textarea
                autoFocus
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                placeholder="Informe o motivo de encerrar este contato"
                rows={4}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <Label className="text-xs text-muted-foreground">Motivo informado</Label>
              <p className="text-sm text-muted-foreground italic line-clamp-2">"{motivo}"</p>
            </div>
            <div className="space-y-2">
              <Label className="text-xs">Deseja agendar um novo contato para uma nova tentativa?</Label>
              <RadioGroup value={agendarNovo} onValueChange={setAgendarNovo} className="flex gap-4">
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="sim" id="enc-sim" />
                  <Label htmlFor="enc-sim" className="text-sm font-normal cursor-pointer">Sim, agendar nova data</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="nao" id="enc-nao" />
                  <Label htmlFor="enc-nao" className="text-sm font-normal cursor-pointer">Não, encerrar definitivamente</Label>
                </div>
              </RadioGroup>
            </div>
            {agendarNovo === "sim" && (
              <div>
                <Label className="text-xs">Data da nova tentativa *</Label>
                <Input type="date" value={novaData} onChange={(e) => setNovaData(e.target.value)} />
              </div>
            )}
            {agendarNovo === "nao" && (
              <p className="text-xs text-muted-foreground bg-muted/50 rounded-md p-2.5">
                A oportunidade será marcada como <strong>perdida</strong> com o motivo informado.
              </p>
            )}
          </div>
        )}

        <DialogFooter className="gap-2">
          {step === 0 ? (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
              <Button onClick={() => setStep(1)} disabled={!canAdvance} className="inline-flex items-center gap-1.5">
                Avançar <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setStep(0)} disabled={saving}>Voltar</Button>
              <Button onClick={handleSave} disabled={saving || !canSave} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {saving ? "Salvando..." : "Encerrar contato"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}