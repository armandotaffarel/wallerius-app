import { useState } from "react";
import { Hash, Clock, Trash2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/shared/StatusBadge";
import { base44 } from "@/api/base44Client";
import { toUtcDate } from "@/lib/dateFormat";

// Classifica a origem do processo na fila:
// - NOVO: origem=novo_negocio (cotação que entra normalmente)
// - RENOVAÇÃO: origem=renovacao_carteira com vigência anterior ainda válida (>= hoje)
// - RECUPERAÇÃO: origem=renovacao_carteira com vigência anterior vencida (< hoje)
const parseLocalDate = (s) => {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

const ORIGEM_STYLES = {
  novo: "bg-primary/10 text-primary border-primary/20",
  renovacao: "bg-chart-3/10 text-chart-3 border-chart-3/20",
  recuperacao: "bg-destructive/10 text-destructive border-destructive/20",
};
const ORIGEM_LABELS = {
  novo: "COTAÇÃO NOVO",
  renovacao: "COTAÇÃO PARA RENOVAÇÃO",
  recuperacao: "COTAÇÃO PARA RECUPERAÇÃO",
};

const getOrigem = (q) => {
  if (q.origem !== "renovacao_carteira") return "novo";
  const end = parseLocalDate(q.prior_coverage_end);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (!end) return "renovacao";
  return end < today ? "recuperacao" : "renovacao";
};

// Card da etapa "Cotações Solicitadas" — processos enviados pelo vendedor que
// estão aguardando um operador (backoffice) ou Master pegar. O botão "Enviar
// para Em Cotação" atribui o processo ao operador (assign_to_me), movendo-o
// para a etapa seguinte. Visível apenas para operadores/Master; vendedores
// apenas acompanham o status.
// Tempo decorrido desde a data até agora. O created_date da plataforma vem em
// UTC sem sufixo "Z"; sem tratá-lo como UTC o navegador o interpreta como hora
// local, produzindo contagens negativas (ex.: "há -179 min" em fuso Brasília).
// toUtcDate anexa o "Z" quando necessário, e Date.now() já é um instante UTC
// absoluto — a diferença (tempo decorrido real) é independente do fuso do viewer.
const timeSince = (date) => {
  if (!date) return "-";
  const ref = toUtcDate(date);
  if (isNaN(ref.getTime())) return "-";
  const mins = Math.floor((Date.now() - ref.getTime()) / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours}h ${mins % 60}min`;
  return `há ${Math.floor(hours / 24)} dias`;
};

export default function SolicitadasGroupCard({ quotes, userMap, userRole, onOpen, onDelete, onAssigned }) {
  const isOperator = ["master", "backoffice"].includes(userRole);
  const [busyId, setBusyId] = useState(null);

  const assign = async (quoteId) => {
    setBusyId(quoteId);
    try {
      const res = await base44.functions.invoke("quoteProcessAction", { action: "assign_to_me", quote_id: quoteId });
      if (res.data?.error) { alert(res.data.error); return; }
      onAssigned?.();
    } finally {
      setBusyId(null);
    }
  };

  const COLS = ["Processo", "Cliente", "Ramo", "Origem", "Vendedor", "Status", "Tempo", "Ações"];

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden shadow-soft">
      <div className="flex items-center gap-2.5 px-4 py-3 bg-muted/30 border-b border-border">
        <span className="h-2 w-2 rounded-full bg-primary/70 shrink-0" />
        <h3 className="text-sm font-semibold text-foreground">Cotações Solicitadas</h3>
        <span className="text-xs font-medium text-muted-foreground bg-background border border-border rounded-full px-2 py-0.5 min-w-[24px] text-center">{quotes.length}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              {COLS.map((h) => (
                <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {quotes.map((q) => (
              <tr key={q.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <Hash className="h-3.5 w-3.5 text-primary/60" />{q.process_number || "-"}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{q.type || "-"}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide border whitespace-nowrap ${ORIGEM_STYLES[getOrigem(q)]}`}>
                    {ORIGEM_LABELS[getOrigem(q)]}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{userMap[q.salesperson_email] || q.salesperson_name || q.salesperson_email || "-"}</td>
                <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                  <div className="flex items-center gap-1"><Clock className="h-3 w-3" />{timeSince(q.sent_to_operator_at || q.created_date)}</div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    {isOperator && q.status === "aguardando_atribuicao" && (
                      <Button size="sm" disabled={busyId === q.id} onClick={() => assign(q.id)} className="bg-primary text-primary-foreground h-6 px-2 text-[10px] font-semibold tracking-wide whitespace-nowrap">
                        {busyId === q.id ? "Atribuindo..." : "ATRIBUIR A MIM"}
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-foreground hover:text-primary" onClick={() => onOpen(q)} title="Abrir processo">
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); onDelete(q); }} title="Excluir">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}