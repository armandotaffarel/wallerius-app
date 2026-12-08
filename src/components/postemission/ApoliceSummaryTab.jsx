import { fmtBRL } from "@/lib/postEmission";

const Card = ({ label, value, tone = "default", raw = false }) => {
  const toneCls = {
    default: "text-foreground",
    positive: "text-secondary",
    negative: "text-destructive",
    accent: "text-primary"
  }[tone];
  return (
    <div className="bg-muted/30 border border-border rounded-xl p-4">
      <p className="text-[11px] text-muted-foreground uppercase tracking-wider">{label}</p>
      <p className={`text-lg font-heading font-bold ${toneCls} mt-1`}>{raw ? value : fmtBRL(value)}</p>
    </div>
  );
};

// `canSeeCommission`: comissão, impostos, saldos e repasses só existem para
// master/admin. Operadores, vendedores, revendas e prepostos veem apenas prêmios.
export default function ApoliceSummaryTab({ summary, policy, canSeeCommission = false, canSeeRate = false }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card label="Prêmio original (líq.)" value={summary.premio_original} />
        <Card label="Prêmio vigente atualizado" value={summary.premio_vigente} accent="accent" />
        {canSeeRate && <Card label="% de comissão" raw value={policy?.commission_rate ? `${policy.commission_rate}%` : "—"} />}
        {canSeeCommission && (
          <>
            <Card label="Comissão original" value={summary.comissao_original} />
            <Card label="Comissão atualizada" value={summary.comissao_prevista_atualizada} accent="accent" />
            <Card label="Comissão recebida" value={summary.comissao_recebida} tone="positive" />
          </>
        )}
      </div>
      {canSeeCommission && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Card label="Estornos" value={summary.comissao_estornada} tone="negative" />
            <Card label="Impostos" value={summary.impostos} />
            <Card label="Comissão bruta realizada" value={summary.comissao_bruta_realizada} />
            <Card label="Comissão líquida realizada" value={summary.comissao_liquida_realizada} />
            <Card label="Saldo a receber" value={summary.saldo_a_receber} accent="accent" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <Card label="Repasse disponível" value={summary.repasse_disponivel} />
            <Card label="Repasse liberado" value={summary.repasse_liberado} />
            <Card label="Repasse pago" value={summary.repasse_pago} tone="positive" />
          </div>
        </>
      )}
      <div className="bg-muted/20 border border-border rounded-xl p-4 text-xs text-muted-foreground">
        <p><span className="font-medium text-foreground">Status da apólice:</span> {summary.status_apolice}</p>
        <p className="mt-1"><span className="font-medium text-foreground">Seguradora:</span> {policy?.insurer} · <span className="font-medium text-foreground">Ramo:</span> {policy?.insurance_line} · <span className="font-medium text-foreground">Vigência:</span> {policy?.start_date} → {policy?.end_date}</p>
      </div>
    </div>
  );
}