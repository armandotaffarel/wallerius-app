import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/lib/userDisplay";
import { logChange } from "@/lib/auditLog";
import { round } from "@/lib/postEmission";

// Lançamento manual de comissão recebida (crédito) ou estorno conciliado.
// Só vira "recebida/estornada" após aprovação financeira.
export default function CommissionEntryDialog({ open, onOpenChange, policy, user, onSaved, fixedType }) {
  const [type, setType] = useState(fixedType || "credito");
  const [value, setValue] = useState(0);
  const [installmentNumber, setInstallmentNumber] = useState("");
  const [competence, setCompetence] = useState(new Date().toISOString().slice(0, 7));
  const [creditDate, setCreditDate] = useState(new Date().toISOString().slice(0, 10));
  const [statementRef, setStatementRef] = useState("");
  const [taxValue, setTaxValue] = useState(0);
  const [notes, setNotes] = useState("");
  const [approveNow, setApproveNow] = useState(true);
  const [saving, setSaving] = useState(false);

  const close = (v) => { if (!v) { setValue(0); setStatementRef(""); setNotes(""); } onOpenChange(v); };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!Number(value)) { alert("Informe o valor do lançamento."); return; }
    setSaving(true);
    try {
      const approved = approveNow;
      const entry = {
        policy_id: policy.id,
        policy_number: policy.policy_number || "",
        installment_number: installmentNumber ? Number(installmentNumber) : null,
        insurer: policy.insurer || "",
        client_name: policy.client_name || "",
        competence,
        expected_date: creditDate,
        credit_date: creditDate,
        value: round(Math.abs(Number(value))),
        type: type === "estorno" ? "estorno" : "credito",
        statement_reference: statementRef,
        origin: "manual",
        status: approved ? "aprovado" : "aguardando_conferencia",
        approved,
        approved_by_email: approved ? user?.email || "" : "",
        approved_at: approved ? new Date().toISOString() : "",
        tax_value: round(Number(taxValue) || 0),
        reseller_id: policy.reseller_id || "",
        salesperson_email: policy.salesperson_email || "",
        salesperson_name: policy.salesperson_name || "",
        user_email: user?.email || "",
        user_name: user ? getUserDisplayName(user) : "",
        notes
      };
      await base44.entities.CommissionConciliation.create(entry);
      await logChange({ user, entityType: "commission", entityId: policy.id, recordLabel: policy.policy_number || policy.id, action: "create", newData: entry });

      // Atualiza recebido na parcela correspondente da agenda, se informado.
      if (installmentNumber && approved) {
        const sched = await base44.entities.PolicyCommissionSchedule.filter({ policy_id: policy.id, installment_number: Number(installmentNumber) });
        if (sched[0]) {
          const received = round(Number(sched[0].received_value || 0) + (type === "estorno" ? -Math.abs(Number(value)) : Math.abs(Number(value))));
          const status = received <= 0 ? "prevista" : (received >= sched[0].expected_value ? "recebida" : "parcialmente_recebida");
          await base44.entities.PolicyCommissionSchedule.update(sched[0].id, { received_value: received, status: type === "estorno" ? "estornada" : status });
        }
      }

      close(false);
      if (onSaved) onSaved();
    } catch (err) {
      alert("Erro ao lançar comissão: " + (err?.message || err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md bg-card border-border">
        <DialogHeader>
          <DialogTitle className="font-heading">{type === "estorno" ? "Registrar estorno" : "Lançar comissão recebida"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-3">
          <p className="text-xs text-muted-foreground">Apólice <span className="font-medium text-foreground">{policy?.policy_number || "—"}</span> · {policy?.client_name || ""}</p>
          {!fixedType && (
            <div>
              <Label className="text-xs">Tipo do lançamento</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="credito">Crédito (comissão recebida)</SelectItem>
                  <SelectItem value="estorno">Estorno</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Valor (R$) *</Label>
              <CurrencyInput required value={value} onChange={(v) => setValue(v)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Parcela (opcional)</Label>
              <Input type="number" value={installmentNumber} onChange={(e) => setInstallmentNumber(e.target.value)} className="bg-muted/50" placeholder="Ex: 3" />
            </div>
            <div>
              <Label className="text-xs">Competência</Label>
              <Input type="month" value={competence} onChange={(e) => setCompetence(e.target.value)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Data do crédito</Label>
              <Input type="date" value={creditDate} onChange={(e) => setCreditDate(e.target.value)} className="bg-muted/50" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Imposto (R$)</Label>
              <CurrencyInput value={taxValue} onChange={(v) => setTaxValue(v)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Referência do extrato</Label>
              <Input value={statementRef} onChange={(e) => setStatementRef(e.target.value)} className="bg-muted/50" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Observações</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="bg-muted/50" rows={2} />
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input type="checkbox" checked={approveNow} onChange={(e) => setApproveNow(e.target.checked)} />
            Aprovar e baixar agora (entra como recebida/estornada)
          </label>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => close(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : "Lançar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}