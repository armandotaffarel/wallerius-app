import { fmtDate } from "@/lib/postEmission";

const Field = ({ label, value }) => (
  <div className="flex flex-col py-2 border-b border-border/40">
    <span className="text-[11px] text-muted-foreground uppercase tracking-wider">{label}</span>
    <span className="text-sm text-foreground font-medium">{value || "-"}</span>
  </div>
);

export default function ApoliceDadosTab({ policy, originQuote, hideCommission }) {
  return (
    <div className="grid md:grid-cols-2 gap-x-6">
      <Field label="Número da apólice" value={policy?.policy_number} />
      <Field label="Negócio de origem (processo)" value={policy?.process_number || originQuote?.process_number} />
      <Field label="Cliente" value={policy?.client_name} />
      <Field label="Seguradora" value={policy?.insurer} />
      <Field label="Ramo" value={policy?.insurance_line} />
      <Field label="Vendedor" value={policy?.salesperson_name || policy?.salesperson_email} />
      <Field label="Revenda" value={policy?.reseller_name || policy?.reseller_id} />
      <Field label="Início da vigência" value={fmtDate(policy?.start_date)} />
      <Field label="Fim da vigência" value={fmtDate(policy?.end_date)} />
      <Field label="Prêmio total emitido" value={policy?.premium ? `R$ ${Number(policy.premium).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "-"} />
      <Field label="Prêmio líquido emitido" value={policy?.net_premium ? `R$ ${Number(policy.net_premium).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "-"} />
      {!hideCommission && (
        <Field label="% de comissão" value={policy?.commission_rate != null ? `${policy.commission_rate}%` : "-"} />
      )}
      <Field label="Parcelas (do negócio)" value={originQuote?.installments_count || "-"} />
      <Field label="Forma de pagamento" value={originQuote?.payment_method || "-"} />
      <Field label="Status cadastrado" value={policy?.status} />
    </div>
  );
}