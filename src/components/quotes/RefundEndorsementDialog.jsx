import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { base44 } from "@/api/base44Client";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { logChange } from "@/lib/auditLog";
import { getUserDisplayName } from "@/lib/userDisplay";
import { updatePolicyRecord } from "@/lib/policyRecord";
import { movementTypeFor, ENDORSEMENT_TYPES } from "@/lib/endorsementCalc";
import { nextEndorsementProcessNumber } from "@/lib/endorsementProcess";
import RefundPolicyPicker from "@/components/quotes/RefundPolicyPicker";
import RefundEndorsementForm from "@/components/quotes/RefundEndorsementForm";

// Endosso criado a partir de Cotações: escolhe a apólice da carteira, aplica o
// tipo de endosso da seguradora e registra a movimentação na apólice — que
// alimenta o prêmio vigente, a comissão prevista e o financeiro.
export default function RefundEndorsementDialog({ open, onOpenChange, onSaved, user }) {
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [processNumber, setProcessNumber] = useState("");

  // Processo que será aberto dentro da apólice para este endosso.
  useEffect(() => {
    if (!selected) { setProcessNumber(""); return; }
    let active = true;
    base44.entities.PolicyMovement.filter({ policy_id: selected.id })
      .then((mv) => { if (active) setProcessNumber(nextEndorsementProcessNumber(mv)); })
      .catch(() => { if (active) setProcessNumber(""); });
    return () => { active = false; };
  }, [selected]);

  useEffect(() => {
    if (!open) return;
    setSelected(null);
    setError("");
    setLoading(true);
    Promise.all([
      base44.entities.Policy.list("-created_date", 300),
      base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500),
    ])
      .then(([formal, quotes]) => {
        const merged = [...(formal || []).map((p) => ({ ...p, quote_id: p.quote_id || "" })), ...(quotes || []).map(quoteToPolicyLike)]
          .filter((p) => p.policy_number)
          .sort((a, b) => String(b.start_date || "").localeCompare(String(a.start_date || "")));
        setPolicies(merged);
      })
      .catch(() => setError("Não foi possível carregar as apólices."))
      .finally(() => setLoading(false));
  }, [open]);

  const handleSubmit = async ({ endorsement_type, endorsement_number, effect_date, reason, detail, notes, document_url, calc }) => {
    setSaving(true);
    setError("");
    try {
      const policy = selected;
      const type = movementTypeFor(calc.premium_delta, endorsement_type);
      const recordDate = new Date().toISOString().slice(0, 10);
      // Número do processo recalculado no momento de gravar, para não repetir
      // caso outro endosso tenha sido registrado nessa apólice enquanto o
      // formulário estava aberto.
      const existing = await base44.entities.PolicyMovement.filter({ policy_id: policy.id }).catch(() => []);
      const endorsementProcessNumber = nextEndorsementProcessNumber(existing);
      const movement = {
        policy_id: policy.id,
        policy_number: policy.policy_number || "",
        quote_id: policy.quote_id || "",
        process_number: policy.process_number || "",
        endorsement_process_number: endorsementProcessNumber,
        type,
        endorsement_type,
        endorsement_number: endorsement_number || "",
        record_date: recordDate,
        effect_date,
        reason: detail ? `${reason} · ${detail}` : reason,
        premium_delta: calc.premium_delta,
        commission_delta: calc.commission_delta,
        amount: Math.abs(calc.premium_delta),
        direction: calc.premium_delta < 0 ? "negativo" : "positivo",
        document_url: document_url || "",
        notes: notes || "",
        user_email: user?.email || "",
        user_name: getUserDisplayName(user),
        client_name: policy.client_name || "",
        insurer: policy.insurer || "",
        insurance_line: policy.insurance_line || "",
        reseller_id: policy.reseller_id || "",
        salesperson_email: policy.salesperson_email || "",
        salesperson_name: policy.salesperson_name || "",
        is_canceled: false,
      };
      const createdMovement = await base44.entities.PolicyMovement.create(movement);
      await logChange({
        user,
        entityType: "policy",
        entityId: policy.id,
        recordLabel: policy.policy_number || policy.id,
        action: "create",
        newData: { movement_type: type, endorsement_type, ...movement },
      });

      // O endosso concluído vira um processo de cotação dentro da apólice, que
      // documenta o movimento e notifica o Master.
      let endorsementQuote = null;
      try {
        const res = await base44.functions.invoke("quoteProcessAction", {
          action: "create_endorsement",
          policy_id: policy.id,
          policy_number: policy.policy_number || "",
          endorsement_process_number: endorsementProcessNumber,
          movement_id: createdMovement?.id || "",
          type: policy.insurance_line || "",
          client_id: policy.client_id || "",
          client_name: policy.client_name || "",
          client_cpf_cnpj: policy.client_cpf_cnpj || "",
          insurer: policy.insurer || "",
          salesperson_email: policy.salesperson_email || "",
          salesperson_name: policy.salesperson_name || "",
          reseller_id: policy.reseller_id || "",
          endorsement_type,
          endorsement_type_label: ENDORSEMENT_TYPES.find((t) => t.value === endorsement_type)?.label || "",
          reason: movement.reason,
          premium_delta: calc.premium_delta,
          commission_delta: calc.commission_delta,
        });
        endorsementQuote = res.data?.quote || null;
      } catch {
        // A movimentação financeira já está gravada; uma falha pontual ao abrir
        // o processo de acompanhamento não pode desfazer o endosso.
      }

      // Cancelamento total: encerra a apólice e as parcelas futuras da agenda,
      // como no fluxo de cancelamento da Gestão de Apólices.
      if (endorsement_type === "cancelamento_total") {
        const schedule = await base44.entities.PolicyCommissionSchedule.filter({ policy_id: policy.id });
        for (const p of schedule) {
          if (!["recebida", "parcialmente_recebida", "cancelada"].includes(p.status)) {
            await base44.entities.PolicyCommissionSchedule.update(p.id, {
              status: "cancelada",
              notes: `Cancelada por endosso de cancelamento total em ${recordDate}`,
            });
          }
        }
        await updatePolicyRecord(policy, { status: "cancelled" });
        await logChange({
          user,
          entityType: "policy",
          entityId: policy.id,
          recordLabel: policy.policy_number || policy.id,
          action: "update",
          oldData: { status: policy.status },
          newData: { status: "cancelled", endorsement_type },
        });
      }

      onOpenChange(false);
      if (onSaved) onSaved(movement, policy, endorsementQuote);
    } catch (e) {
      setError(e?.message || "Não foi possível registrar o endosso.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">Novo Endosso de Apólice</DialogTitle>
        </DialogHeader>
        {error && <p className="text-xs text-destructive">{error}</p>}
        {selected ? (
          <RefundEndorsementForm
            policy={selected}
            processNumber={processNumber}
            saving={saving}
            onBack={() => setSelected(null)}
            onSubmit={handleSubmit}
          />
        ) : (
          <RefundPolicyPicker policies={policies} loading={loading} onSelect={setSelected} />
        )}
      </DialogContent>
    </Dialog>
  );
}