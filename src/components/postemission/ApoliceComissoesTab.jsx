import { fmtBRL, fmtDate } from "@/lib/postEmission";

const STATUS_LABEL = {
  conciliado_automatico: "Conciliado auto.", conciliado_manual: "Conciliado manual",
  conciliado_parcial: "Parcial", divergencia_valor: "Divergência de valor",
  apolice_nao_identificada: "Apólice não identificada", possivel_estorno: "Possível estorno",
  aguardando_conferencia: "Aguardando conferência", aprovado: "Aprovado", rejeitado: "Rejeitado"
};
const statusColor = (s) => ({
  aprovado: "text-secondary bg-secondary/10",
  conciliado_automatico: "text-secondary bg-secondary/10",
  conciliado_manual: "text-secondary bg-secondary/10",
  aguardando_conferencia: "text-chart-3 bg-chart-3/10",
  divergencia_valor: "text-destructive bg-destructive/10",
  apolice_nao_identificada: "text-destructive bg-destructive/10",
  rejeitado: "text-destructive bg-destructive/10",
  possivel_estorno: "text-chart-4 bg-chart-4/10",
  conciliado_parcial: "text-chart-3 bg-chart-3/10"
}[s] || "text-muted-foreground bg-muted");

export default function ApoliceComissoesTab({ conciliations, canEdit, onApprove, onReject, onNewEntry }) {
  if (!conciliations.length) return (
    <div className="text-center py-8">
      <p className="text-sm text-muted-foreground mb-3">Nenhum lançamento conciliado ainda.</p>
      {canEdit && <button onClick={onNewEntry} className="text-sm text-primary underline">Lançar comissão recebida</button>}
    </div>
  );
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        {canEdit && <button onClick={onNewEntry} className="text-xs text-primary underline">+ Lançamento manual</button>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider">
              <th className="text-left py-2 px-3">Data</th>
              <th className="text-left py-2 px-3">Competência</th>
              <th className="text-left py-2 px-3">Tipo</th>
              <th className="text-left py-2 px-3">Referência</th>
              <th className="text-right py-2 px-3">Valor</th>
              <th className="text-right py-2 px-3">Imposto</th>
              <th className="text-left py-2 px-3">Status</th>
              {canEdit && <th className="text-left py-2 px-3">Ações</th>}
            </tr>
          </thead>
          <tbody>
            {conciliations.slice().sort((a, b) => (b.credit_date || "").localeCompare(a.credit_date || "")).map((c) => (
              <tr key={c.id} className="border-b border-border/40">
                <td className="py-2.5 px-3">{fmtDate(c.credit_date)}</td>
                <td className="py-2.5 px-3">{c.competence || "-"}</td>
                <td className="py-2.5 px-3">{c.type === "estorno" ? "Estorno" : "Crédito"}</td>
                <td className="py-2.5 px-3 text-xs text-muted-foreground">{c.statement_reference || c.origin}</td>
                <td className="py-2.5 px-3 text-right">{fmtBRL(c.value)}</td>
                <td className="py-2.5 px-3 text-right">{fmtBRL(c.tax_value || 0)}</td>
                <td className="py-2.5 px-3"><span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusColor(c.status)}`}>{STATUS_LABEL[c.status] || c.status}</span></td>
                {canEdit && <td className="py-2.5 px-3 space-x-2 text-xs">
                  {c.status !== "aprovado" && c.status !== "rejeitado" && <button onClick={() => onApprove(c)} className="text-secondary underline">Aprovar</button>}
                  {c.status !== "rejeitado" && c.status !== "aprovado" && <button onClick={() => onReject(c)} className="text-destructive underline">Rejeitar</button>}
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}