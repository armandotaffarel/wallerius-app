import { fmtBRL, fmtDate, MOVEMENT_TYPES } from "@/lib/postEmission";
import StoredDocumentLink from "@/components/shared/StoredDocumentLink";

export default function ApoliceMovementsTab({ movements, canEdit, onNewMovement, onVoid, canSeeCommission = false }) {
  return (
    <div className="space-y-3">
      <div className="flex justify-between">
        <p className="text-xs text-muted-foreground">Histórico imutável de endossos, cancelamentos, estornos e demais ajustes.</p>
        {canEdit && <button onClick={onNewMovement} className="text-xs text-primary underline">+ Movimentação</button>}
      </div>
      {!movements.length ? (
        <p className="text-sm text-muted-foreground text-center py-8">Nenhuma movimentação registrada.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-[11px] text-muted-foreground uppercase tracking-wider">
                <th className="text-left py-2 px-3">Processo</th>
                <th className="text-left py-2 px-3">Data</th>
                <th className="text-left py-2 px-3">Tipo</th>
                <th className="text-left py-2 px-3">Endosso</th>
                <th className="text-left py-2 px-3">Motivo</th>
                <th className="text-right py-2 px-3">Δ Prêmio</th>
                {canSeeCommission && <th className="text-right py-2 px-3">Δ Comissão</th>}
                <th className="text-left py-2 px-3">Responsável</th>
                <th className="text-left py-2 px-3">Situação</th>
                <th className="text-left py-2 px-3">Documento</th>
              </tr>
            </thead>
            <tbody>
              {movements.slice().sort((a, b) => (b.record_date || "").localeCompare(a.record_date || "")).map((m) => (
                <tr key={m.id} className={`border-b border-border/40 ${m.is_canceled ? "opacity-50 line-through" : ""}`}>
                  <td className="py-2.5 px-3 text-xs font-semibold text-primary">{m.endorsement_process_number || "—"}</td>
                  <td className="py-2.5 px-3">{fmtDate(m.record_date)}</td>
                  <td className="py-2.5 px-3">{MOVEMENT_TYPES[m.type]?.label || m.type}</td>
                  <td className="py-2.5 px-3 text-xs">{m.endorsement_number || "-"}</td>
                  <td className="py-2.5 px-3">{m.reason || "-"}</td>
                  <td className="py-2.5 px-3 text-right">{m.premium_delta ? fmtBRL(m.premium_delta) : "-"}</td>
                  {canSeeCommission && <td className="py-2.5 px-3 text-right">{m.commission_delta ? fmtBRL(m.commission_delta) : "-"}</td>}
                  <td className="py-2.5 px-3 text-xs">{m.user_name || m.user_email || "-"}</td>
                  <td className="py-2.5 px-3 text-xs">{m.is_canceled ? "Anulada" : "Ativa"}</td>
                  <td className="py-2.5 px-3 text-xs"><StoredDocumentLink uri={m.document_url} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}