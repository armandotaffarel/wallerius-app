import { fmtBRL, fmtDate } from "@/lib/postEmission";

const STATUS_LABEL = {
  prevista: "Prevista", a_vencer: "A vencer", vencida: "Vencida",
  parcialmente_recebida: "Parcial", recebida: "Recebida",
  cancelada: "Cancelada", substituida_por_ajuste: "Substituída", estornada: "Estornada"
};
const statusColor = (s) => ({
  prevista: "text-muted-foreground bg-muted",
  a_vencer: "text-primary bg-primary/10",
  vencida: "text-destructive bg-destructive/10",
  parcialmente_recebida: "text-chart-3 bg-chart-3/10",
  recebida: "text-secondary bg-secondary/10",
  cancelada: "text-muted-foreground bg-muted",
  estornada: "text-destructive bg-destructive/10",
  substituida_por_ajuste: "text-chart-4 bg-chart-4/10"
}[s] || "text-muted-foreground bg-muted");

export default function ApoliceParcelasTab({ schedule, onEditStatus, canEdit }) {
  if (!schedule.length) return <p className="text-sm text-muted-foreground text-center py-8">Agenda de comissões ainda não gerada para esta apólice.</p>;
  const totalExpected = schedule.reduce((s, p) => s + (p.status !== "cancelada" ? p.expected_value : 0), 0);
  const totalReceived = schedule.reduce((s, p) => s + (p.received_value || 0), 0);
  return (
    <div className="space-y-3">
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span>Previsto ativo: <b className="text-foreground">{fmtBRL(totalExpected)}</b></span>
        <span>Recebido: <b className="text-secondary">{fmtBRL(totalReceived)}</b></span>
        <span>Saldo: <b className="text-primary">{fmtBRL(totalExpected - totalReceived)}</b></span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider">
              <th className="text-left py-2 px-3">Parcela</th>
              <th className="text-left py-2 px-3">Vencimento</th>
              <th className="text-left py-2 px-3">Competência</th>
              <th className="text-right py-2 px-3">Previsto</th>
              <th className="text-right py-2 px-3">Recebido</th>
              <th className="text-right py-2 px-3">Saldo</th>
              <th className="text-left py-2 px-3">Status</th>
              {canEdit && <th className="text-left py-2 px-3">Ação</th>}
            </tr>
          </thead>
          <tbody>
            {schedule.slice().sort((a, b) => a.installment_number - b.installment_number).map((p) => {
              const saldo = (p.status === "cancelada" ? 0 : p.expected_value) - (p.received_value || 0);
              return (
                <tr key={p.id} className="border-b border-border/40">
                  <td className="py-2.5 px-3">{p.installment_number}</td>
                  <td className="py-2.5 px-3">{fmtDate(p.due_date)}</td>
                  <td className="py-2.5 px-3">{p.competence || "-"}</td>
                  <td className="py-2.5 px-3 text-right">{fmtBRL(p.expected_value)}</td>
                  <td className="py-2.5 px-3 text-right">{fmtBRL(p.received_value || 0)}</td>
                  <td className="py-2.5 px-3 text-right">{fmtBRL(saldo)}</td>
                  <td className="py-2.5 px-3"><span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusColor(p.status)}`}>{STATUS_LABEL[p.status] || p.status}</span></td>
                  {canEdit && <td className="py-2.5 px-3"><button onClick={() => onEditStatus(p)} className="text-[11px] text-primary underline">Editar</button></td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}