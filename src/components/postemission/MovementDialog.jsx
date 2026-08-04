import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/lib/userDisplay";
import { logChange } from "@/lib/auditLog";
import { MOVEMENT_TYPES, originalCommission, round } from "@/lib/postEmission";

// Dialog genérico para registrar movimentações pós-emissão (endosso, cancelamento,
// estorno, reativação, etc.). Nunca altera a apólice original; cria uma
// PolicyMovement e, para cancelamento, cancela as parcelas futuras da agenda.
export default function MovementDialog({ open, onOpenChange, policy, user, type, onSaved }) {
  const meta = MOVEMENT_TYPES[type] || {};
  const [reason, setReason] = useState("");
  const [endorsementNumber, setEndorsementNumber] = useState("");
  const [premiumDelta, setPremiumDelta] = useState(0);
  const [commissionDelta, setCommissionDelta] = useState(0);
  const [value, setValue] = useState(0);
  const [effectDate, setEffectDate] = useState(new Date().toISOString().slice(0, 10));
  const [documentUrl, setDocumentUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [cancelFrom, setCancelFrom] = useState(1);
  const [saving, setSaving] = useState(false);

  const isEndosso = type === "endosso_aumento" || type === "endosso_reducao";
  const isCancel = type === "cancelamento_solicitado" || type === "cancelamento_inadimplencia";
  const isEstorno = type === "estorno";

  const reset = () => {
    setReason(""); setEndorsementNumber(""); setPremiumDelta(0); setCommissionDelta(0);
    setValue(0); setDocumentUrl(""); setNotes(""); setCancelFrom(1);
  };

  const close = (v) => { if (!v) reset(); onOpenChange(v); };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isCancel && !reason) { alert("Informe o motivo do cancelamento."); return; }
    setSaving(true);
    try {
      const recordDate = new Date().toISOString().slice(0, 10);
      const direction = meta.direction;
      let pDelta = 0, cDelta = 0, amount = 0;
      if (isEndosso) {
        pDelta = direction === "positivo" ? Math.abs(Number(premiumDelta)) : -Math.abs(Number(premiumDelta));
        cDelta = direction === "positivo" ? Math.abs(Number(commissionDelta)) : -Math.abs(Number(commissionDelta));
        amount = Math.abs(Number(premiumDelta));
      } else if (isCancel) {
        cDelta = -Math.abs(Number(commissionDelta));
        amount = Math.abs(Number(commissionDelta));
      } else if (isEstorno) {
        cDelta = -Math.abs(Number(value));
        amount = Math.abs(Number(value));
      } else {
        amount = Math.abs(Number(value) || Number(commissionDelta));
      }

      const movement = {
        policy_id: policy.id,
        policy_number: policy.policy_number || "",
        quote_id: policy.quote_id || "",
        process_number: policy.process_number || "",
        type,
        endorsement_number: endorsementNumber || "",
        record_date: recordDate,
        effect_date: effectDate,
        reason,
        premium_delta: round(pDelta),
        commission_delta: round(cDelta),
        amount: round(amount),
        direction,
        document_url: documentUrl,
        notes,
        user_email: user?.email || "",
        user_name: user ? getUserDisplayName(user) : "",
        client_name: policy.client_name || "",
        insurer: policy.insurer || "",
        insurance_line: policy.insurance_line || "",
        reseller_id: policy.reseller_id || "",
        salesperson_email: policy.salesperson_email || "",
        salesperson_name: policy.salesperson_name || "",
        is_canceled: false
      };
      await base44.entities.PolicyMovement.create(movement);
      await logChange({ user, entityType: "policy", entityId: policy.id, recordLabel: policy.policy_number || policy.id, action: "create", newData: { movement_type: type, ...movement } });

      // Cancelamento: marca parcelas futuras como canceladas na agenda.
      if (isCancel) {
        const sched = await base44.entities.PolicyCommissionSchedule.filter({ policy_id: policy.id });
        for (const p of sched) {
          if (p.installment_number >= Number(cancelFrom) && !["recebida", "parcialmente_recebida"].includes(p.status)) {
            await base44.entities.PolicyCommissionSchedule.update(p.id, { status: "cancelada", notes: `Cancelada por ${type} em ${recordDate}` });
          }
        }
        // Atualiza status da apólice
        await base44.entities.Policy.update(policy.id, { status: type === "cancelamento_inadimplencia" ? "cancelled" : "cancelled" });
        await logChange({ user, entityType: "policy", entityId: policy.id, recordLabel: policy.policy_number || policy.id, action: "update", oldData: { status: policy.status }, newData: { status: "cancelled", cancel_from_installment: Number(cancelFrom) } });
      }

      if (isEstorno) {
        // Estorno cria também um lançamento de conciliação (estorno) aprovado,
        // reduzindo a comissão realizada sem apagar pagamentos anteriores.
        await base44.entities.CommissionConciliation.create({
          policy_id: policy.id,
          policy_number: policy.policy_number || "",
          insurer: policy.insurer || "",
          client_name: policy.client_name || "",
          competence: effectDate.slice(0, 7),
          expected_date: effectDate,
          credit_date: effectDate,
          value: round(Math.abs(Number(value))),
          type: "estorno",
          origin: "manual",
          status: "aprovado",
          approved: true,
          approved_by_email: user?.email || "",
          approved_at: new Date().toISOString(),
          reseller_id: policy.reseller_id || "",
          salesperson_email: policy.salesperson_email || "",
          salesperson_name: policy.salesperson_name || "",
          user_email: user?.email || "",
          user_name: user ? getUserDisplayName(user) : "",
          notes: reason || "Estorno registrado"
        });
      }

      await base44.entities.Notification.create({
        user_email: policy.salesperson_email || "",
        type: "commission",
        title: `Movimentação na apólice ${policy.policy_number || ""}`,
        message: `${meta.label} registrada em ${recordDate}.`,
        link: `/gestao-apolices/${policy.id}`,
        reseller_id: policy.reseller_id || ""
      }).catch(() => {});

      close(false);
      if (onSaved) onSaved();
    } catch (err) {
      alert("Erro ao registrar movimentação: " + (err?.message || err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="font-heading">{meta.label || "Registrar movimentação"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-3">
          <p className="text-xs text-muted-foreground">Apólice: <span className="font-medium text-foreground">{policy?.policy_number || "—"}</span> · {policy?.client_name || ""}</p>
          {isEndosso && (
            <>
              <div>
                <Label className="text-xs">Número do endosso</Label>
                <Input value={endorsementNumber} onChange={(e) => setEndorsementNumber(e.target.value)} className="bg-muted/50" placeholder="Ex: 01/2026" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Δ Prêmio (R$)</Label>
                  <Input type="number" step="0.01" value={premiumDelta} onChange={(e) => setPremiumDelta(e.target.value)} className="bg-muted/50" />
                </div>
                <div>
                  <Label className="text-xs">Δ Comissão (R$)</Label>
                  <Input type="number" step="0.01" value={commissionDelta} onChange={(e) => setCommissionDelta(e.target.value)} className="bg-muted/50" />
                </div>
              </div>
            </>
          )}
          {(isCancel) && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Cancelar parcelas a partir de</Label>
                <Select value={String(cancelFrom)} onValueChange={(v) => setCancelFrom(Number(v))}>
                  <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Comissão cancelada (R$)</Label>
                <Input type="number" step="0.01" value={commissionDelta} onChange={(e) => setCommissionDelta(e.target.value)} className="bg-muted/50" placeholder="0,00" />
              </div>
            </div>
          )}
          {isEstorno && (
            <div>
              <Label className="text-xs">Valor estornado (R$) *</Label>
              <Input required type="number" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} className="bg-muted/50" placeholder="0,00" />
            </div>
          )}
          <div>
            <Label className="text-xs">Data do efeito</Label>
            <Input type="date" value={effectDate} onChange={(e) => setEffectDate(e.target.value)} className="bg-muted/50" />
          </div>
          <div>
            <Label className="text-xs">Motivo</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} className="bg-muted/50" placeholder="Motivo da movimentação" />
          </div>
          <div>
            <Label className="text-xs">Documento (URL)</Label>
            <Input value={documentUrl} onChange={(e) => setDocumentUrl(e.target.value)} className="bg-muted/50" placeholder="https://..." />
          </div>
          <div>
            <Label className="text-xs">Observações</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="bg-muted/50" rows={2} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => close(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : "Registrar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}