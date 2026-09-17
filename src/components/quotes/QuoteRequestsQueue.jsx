import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Hash, Clock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/shared/StatusBadge";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";

const VENDOR_SOLICITADAS_STATUSES = ["aguardando_atribuicao", "atribuida_operador", "em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes"];

// Classifica a origem do processo na fila:
// - NOVO: origem=novo_negocio (cotação que entra normalmente)
// - RENOVAÇÃO: origem=renovacao_carteira com vigência anterior ainda válida (>= hoje)
// - RECUPERAÇÃO: origem=renovacao_carteira com vigência anterior vencida (< hoje)
const parseLocalDateQ = (s) => {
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
  const end = parseLocalDateQ(q.prior_coverage_end);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (!end) return "renovacao";
  return end < today ? "recuperacao" : "renovacao";
};

const timeSince = (date) => {
  if (!date) return "-";
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours}h ${mins % 60}min`;
  return `há ${Math.floor(hours / 24)} dias`;
};

export default function QuoteRequestsQueue({ user, userRole }) {
  const navigate = useNavigate();
  const isOperator = ["master", "backoffice"].includes(userRole);
  const { requestDeleteConfirmation } = useDeleteGuard();

  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const data = await base44.entities.Quote.list("-created_date", 300);
      setQuotes(data);
    } catch (e) {
      setLoadError(true);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  const assignToMe = async (quoteId) => {
    setBusyId(quoteId);
    const res = await base44.functions.invoke("quoteProcessAction", { action: "assign_to_me", quote_id: quoteId });
    setBusyId(null);
    if (res.data?.error) { alert(res.data.error); return; }
    load();
  };

  const assignTransmissionToMe = async (quoteId) => {
    setBusyId(quoteId);
    const res = await base44.functions.invoke("quoteProcessAction", { action: "assign_transmission_to_me", quote_id: quoteId });
    setBusyId(null);
    if (res.data?.error) { alert(res.data.error); return; }
    load();
  };

  const closeQuote = async (quoteId) => {
    const reason = prompt("Motivo do encerramento (processo sem retorno):");
    if (reason === null) return;
    setBusyId(quoteId);
    const res = await base44.functions.invoke("quoteProcessAction", { action: "cancel", quote_id: quoteId, reason });
    setBusyId(null);
    if (res.data?.error) { alert(res.data.error); return; }
    load();
  };

  const handleDelete = (quote) => {
    requestDeleteConfirmation(async () => {
      await base44.entities.Quote.delete(quote.id);
      setQuotes((prev) => prev.filter((q) => q.id !== quote.id));
    }, `Excluir o processo ${quote.process_number || ""}? Esta ação não pode ser desfeita.`);
  };

  const Row = ({ q, action }) => (
    <tr className="border-b border-border/50 hover:bg-muted/20 transition-colors">
      <td className="px-4 py-3"><div className="flex items-center gap-1.5 text-sm font-semibold"><Hash className="h-3.5 w-3.5 text-primary/60" />{q.process_number}</div></td>
      <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
      <td className="px-4 py-3 text-xs text-muted-foreground">{q.type}</td>
      <td className="px-4 py-3">
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wide border whitespace-nowrap ${ORIGEM_STYLES[getOrigem(q)]}`}>
          {ORIGEM_LABELS[getOrigem(q)]}
        </span>
      </td>
      <td className="px-4 py-3 text-xs text-muted-foreground">{isOperator ? (q.salesperson_email || "-") : (q.operator_email || "-")}</td>
      <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
      <td className="px-4 py-3 text-xs text-muted-foreground"><div className="flex items-center gap-1"><Clock className="h-3 w-3" />{timeSince(q.sent_to_operator_at || q.created_date)}</div></td>
      <td className="px-4 py-3">
        <div className="flex gap-1.5">
          {action}
          <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => navigate(`/quote-process?id=${q.id}`)}>Abrir processo</Button>
          <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => handleDelete(q)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );

  const Table = ({ rows, actionFor }) => (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              {["Processo", "Cliente", "Ramo", "Origem", isOperator ? "Vendedor" : "Operador", "Status", "Tempo", ""].map((h) => (
                <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>{rows.map((q) => <Row key={q.id} q={q} action={actionFor ? actionFor(q) : null} />)}</tbody>
        </table>
      </div>
      {rows.length === 0 && <div className="py-10 text-center text-sm text-muted-foreground">Nenhum processo nesta fila</div>}
    </div>
  );

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;

  if (loadError) return (
    <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted-foreground">
      <p>Não foi possível carregar a fila de processos.</p>
      <Button size="sm" variant="outline" onClick={load}>Tentar novamente</Button>
    </div>
  );

  if (!isOperator) {
    return <Table rows={quotes.filter((q) => VENDOR_SOLICITADAS_STATUSES.includes(q.status))} />;
  }

  const disponiveis = quotes.filter((q) => q.status === "aguardando_atribuicao" && !q.operator_email);
  const minhas = quotes.filter((q) => q.operator_email === user?.email && ["atribuida_operador", "em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes", "revisao_solicitada"].includes(q.status));
  const enviadas = quotes.filter((q) => q.operator_email === user?.email && ["enviada_vendedor", "proposta_apresentada", "em_negociacao", "negociacao_fechada", "dados_fechamento_pendente"].includes(q.status));
  const transmDisponiveis = quotes.filter((q) => q.status === "aguardando_transmissao" && !q.transmission_operator_email);
  const transmMinhas = quotes.filter((q) => q.transmission_operator_email === user?.email && ["atribuida_transmissao", "em_transmissao", "pendencia_transmissao", "transmitida"].includes(q.status));
  const transmConcluidas = quotes.filter((q) => q.status === "apolice_emitida");

  const Section = ({ title, rows, actionFor }) => {
    if (!rows || rows.length === 0) return null;
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <Table rows={rows} actionFor={actionFor} />
      </div>
    );
  };

  const hasAny = [disponiveis, minhas, enviadas, transmDisponiveis, transmMinhas, transmConcluidas].some((r) => r.length > 0);

  return (
    <div className="space-y-6">
      <Section title="Disponíveis" rows={disponiveis} actionFor={(q) => (
        <Button size="sm" disabled={busyId === q.id} onClick={() => assignToMe(q.id)} className="bg-primary text-primary-foreground h-7 px-2 text-xs">
          {busyId === q.id ? "Atribuindo..." : "ATRIBUIR PARA MIM"}
        </Button>
      )} />
      <Section title="Atribuídas a Mim" rows={minhas} actionFor={(q) => (
        <Button size="sm" variant="outline" disabled={busyId === q.id} onClick={() => closeQuote(q.id)} className="h-7 px-2 text-xs text-destructive hover:text-destructive">
          Sem Retorno
        </Button>
      )} />
      <Section title="Enviadas ao Vendedor" rows={enviadas} actionFor={(q) => (
        <Button size="sm" variant="outline" disabled={busyId === q.id} onClick={() => closeQuote(q.id)} className="h-7 px-2 text-xs text-destructive hover:text-destructive">
          Sem Retorno
        </Button>
      )} />
      <Section title="Transmissão Disponível" rows={transmDisponiveis} actionFor={(q) => (
        <Button size="sm" disabled={busyId === q.id} onClick={() => assignTransmissionToMe(q.id)} className="bg-primary text-primary-foreground h-7 px-2 text-xs">
          {busyId === q.id ? "Atribuindo..." : "ATRIBUIR TRANSMISSÃO"}
        </Button>
      )} />
      <Section title="Minhas Transmissões" rows={transmMinhas} />
      <Section title="Apólices Emitidas" rows={transmConcluidas} />
      {!hasAny && <div className="py-10 text-center text-sm text-muted-foreground">Nenhum processo na fila</div>}
    </div>
  );
}