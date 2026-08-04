import { useState } from "react";
import { fmtBRL, fmtDate } from "@/lib/postEmission";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/lib/userDisplay";
import { logChange } from "@/lib/auditLog";

const STATUS_LABEL = { projetado: "Projetado", liberado: "Liberado", parcialmente_pago: "Parcial", pago: "Pago", saldo_negativo: "Saldo negativo" };

export default function ApoliceRepassesTab({ passThroughs, policy, user, summary, onSave, canEdit }) {
  const [partnerType, setPartnerType] = useState("revenda");
  const [percent, setPercent] = useState(100);
  const [loading, setLoading] = useState(false);

  // Libera repasse com base na comissão líquida realizada disponível (bruta -
  // impostos) menos o já liberado, multiplicado pelo % do parceiro. Estornos
  // reduziram a líquida automaticamente (cálculo centralizado).
  const liberarRepasse = async () => {
    const base = summary.comissao_liquida_realizada - summary.repasse_liberado;
    if (base <= 0) { alert("Não há comissão conciliada disponível para liberar repasse."); return; }
    const value = Math.round((base * (Number(percent) / 100)) * 100) / 100;
    setLoading(true);
    try {
      await base44.entities.PassThroughPayment.create({
        policy_id: policy.id,
        policy_number: policy.policy_number || "",
        partner_type: partnerType,
        partner_email: partnerType === "vendedor" ? (policy.salesperson_email || "") : "",
        partner_name: partnerType === "vendedor" ? (policy.salesperson_name || "") : (policy.reseller_name || ""),
        reseller_id: policy.reseller_id || "",
        commission_base: base,
        projected_value: 0,
        released_value: value,
        paid_value: 0,
        advance_value: 0,
        balance_due: value,
        tax_percent: 0,
        pass_through_percent: Number(percent),
        status: "liberado",
        release_date: new Date().toISOString().slice(0, 10),
        competence: new Date().toISOString().slice(0, 7),
        user_email: user?.email || "",
        user_name: user ? getUserDisplayName(user) : ""
      });
      await logChange({ user, entityType: "commission", entityId: policy.id, recordLabel: policy.policy_number || policy.id, action: "create", newData: { tipo: "repasse_liberado", value } });
      onSave();
    } catch (e) { alert("Erro ao liberar repasse: " + (e.message || e)); }
    finally { setLoading(false); }
  };

  const registrarPagamento = async (pt) => {
    const pago = prompt("Valor do pagamento (R$):", String(pt.balance_due || 0));
    if (!pago) return;
    const v = Math.round(Number(pago) * 100) / 100;
    const newPaid = Math.round((Number(pt.paid_value || 0) + v) * 100) / 100;
    const status = newPaid >= (pt.released_value || 0) ? "pago" : "parcialmente_pago";
    setLoading(true);
    try {
      await base44.entities.PassThroughPayment.update(pt.id, { paid_value: newPaid, balance_due: Math.round((pt.released_value - newPaid) * 100) / 100, status, payment_date: new Date().toISOString().slice(0, 10) });
      await logChange({ user, entityType: "commission", entityId: policy.id, recordLabel: policy.policy_number || policy.id, action: "update", oldData: pt, newData: { paid_value: newPaid, status } });
      onSave();
    } catch (e) { alert("Erro: " + (e.message || e)); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-muted/30 border border-border rounded-lg p-3"><p className="text-muted-foreground">Comissão líquida realizada</p><p className="font-heading font-bold text-foreground">{fmtBRL(summary.comissao_liquida_realizada)}</p></div>
        <div className="bg-muted/30 border border-border rounded-lg p-3"><p className="text-muted-foreground">Já liberado</p><p className="font-heading font-bold text-primary">{fmtBRL(summary.repasse_liberado)}</p></div>
        <div className="bg-muted/30 border border-border rounded-lg p-3"><p className="text-muted-foreground">Disponível para liberar</p><p className="font-heading font-bold text-secondary">{fmtBRL(Math.max(0, summary.comissao_liquida_realizada - summary.repasse_liberado))}</p></div>
        <div className="bg-muted/30 border border-border rounded-lg p-3"><p className="text-muted-foreground">Saldo negativo a compensar</p><p className="font-heading font-bold text-destructive">{fmtBRL(summary.saldo_negativo)}</p></div>
      </div>
      {canEdit && (
        <div className="flex flex-wrap items-end gap-2 bg-muted/20 border border-border rounded-xl p-3">
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">Parceiro</label>
            <select value={partnerType} onChange={(e) => setPartnerType(e.target.value)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
              <option value="revenda">Revenda</option>
              <option value="vendedor">Vendedor</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-muted-foreground block mb-1">% do parceiro</label>
            <input type="number" value={percent} onChange={(e) => setPercent(e.target.value)} className="h-8 w-20 rounded-md border border-input bg-background px-2 text-xs" />
          </div>
          <button onClick={liberarRepasse} disabled={loading} className="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs">{loading ? "..." : "Liberar repasse"}</button>
        </div>
      )}
      {!passThroughs.length ? (
        <p className="text-sm text-muted-foreground text-center py-6">Nenhum repasse registrado.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider">
                <th className="text-left py-2 px-3">Parceiro</th>
                <th className="text-left py-2 px-3">Liberação</th>
                <th className="text-right py-2 px-3">Base</th>
                <th className="text-right py-2 px-3">Liberado</th>
                <th className="text-right py-2 px-3">Pago</th>
                <th className="text-right py-2 px-3">Saldo</th>
                <th className="text-left py-2 px-3">Status</th>
                {canEdit && <th className="text-left py-2 px-3">Ação</th>}
              </tr>
            </thead>
            <tbody>
              {passThroughs.map((pt) => (
                <tr key={pt.id} className="border-b border-border/40">
                  <td className="py-2.5 px-3 text-xs">{pt.partner_type === "vendedor" ? pt.partner_name : "Revenda"}</td>
                  <td className="py-2.5 px-3">{fmtDate(pt.release_date)}</td>
                  <td className="py-2.5 px-3 text-right">{fmtBRL(pt.commission_base)}</td>
                  <td className="py-2.5 px-3 text-right">{fmtBRL(pt.released_value)}</td>
                  <td className="py-2.5 px-3 text-right">{fmtBRL(pt.paid_value)}</td>
                  <td className="py-2.5 px-3 text-right">{fmtBRL(pt.balance_due)}</td>
                  <td className="py-2.5 px-3 text-xs">{STATUS_LABEL[pt.status] || pt.status}</td>
                  {canEdit && <td className="py-2.5 px-3">{pt.status !== "pago" && <button onClick={() => registrarPagamento(pt)} className="text-[11px] text-primary underline">Registrar pagamento</button>}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}