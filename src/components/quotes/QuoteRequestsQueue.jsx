import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Hash, Clock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/shared/StatusBadge";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import { cn } from "@/lib/utils";

const VENDOR_SOLICITADAS_STATUSES = ["aguardando_atribuicao", "atribuida_operador", "em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes"];

// Horário de Brasília (America/Sao_Paulo, UTC-3 — Brasil não tem DST desde 2019).
// Toda comparação de vencimento e cálculo de tempo de espera usa este fuso,
// garantindo consistência independentemente do fuso do navegador do operador.
const BRASILIA_TZ = "America/Sao_Paulo";
const brasiliaParts = (date = new Date()) => {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: BRASILIA_TZ,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  });
  const p = {};
  fmt.formatToParts(date).forEach((pt) => { p[pt.type] = pt.value; });
  return p;
};
const brasiliaNow = () => {
  const p = brasiliaParts();
  return new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}-03:00`);
};
const brasiliaToday = () => {
  const p = brasiliaParts();
  return new Date(`${p.year}-${p.month}-${p.day}T00:00:00-03:00`);
};
// Interpreta datas no fuso de Brasília: vencimentos "YYYY-MM-DD" viram meia-noite
// de Brasília; timestamps ISO absolutos (com T/Z) continuam absolutos.
const parseBrasiliaDate = (s) => {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s) && s.length <= 10) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}T00:00:00-03:00`);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const rest = s.slice(10);
    if (/T/.test(rest)) {
      // Timestamps ISO sem sufixo de fuso (sem Z nem +HH:MM) vêm da plataforma
      // em UTC; sem o "Z" o navegador os interpreta como horário local,
      // deslocando a contagem de tempo (ex.: "há -179 min" em fuso Brasília).
      // Forçamos a interpretação como UTC antes de qualquer comparação.
      if (!/[Zz]|[+-]\d{2}:?\d{2}$/.test(s)) return new Date(s + "Z");
      return new Date(s);
    }
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return new Date(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}T00:00:00-03:00`);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
};

// Classifica a origem do processo na fila:
// - NOVO: origem=novo_negocio (cotação que entra normalmente) — prioridade 1
// - RECUPERAÇÃO: origem=renovacao_carteira com vigência anterior vencida (< hoje) — prioridade 2
// - RENOVAÇÃO: origem=renovacao_carteira com vigência anterior válida (>= hoje) — prioridade 3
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
const ORIGEM_ORDER = { novo: 0, recuperacao: 1, renovacao: 2 };
const getOrigem = (q) => {
  if (q.origem !== "renovacao_carteira") return "novo";
  const end = parseBrasiliaDate(q.prior_coverage_end);
  const today = brasiliaToday();
  if (!end) return "renovacao";
  return end < today ? "recuperacao" : "renovacao";
};

// Formata datas no fuso de Brasília (dd/mm/aaaa).
const fmtBrasiliaDate = (s) => {
  const d = parseBrasiliaDate(s);
  if (!d) return "-";
  return d.toLocaleDateString("pt-BR", { timeZone: BRASILIA_TZ });
};
// Soma meses a uma data preservando o dia quando possível.
const addMonths = (date, months) => {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() !== day) d.setDate(0); // corrige overflow (ex.: 31/01 + 1m)
  return d;
};
// Célula de vencimento do seguro por origem:
// - NOVO: sem vencimento (cotação nova)
// - RENOVAÇÃO: somente a data de vencimento da apólice (vigência anterior)
// - RECUPERAÇÃO: último vencimento + novo vencimento calculado (12 meses após)
const vencimentoCell = (q) => {
  const origem = getOrigem(q);
  if (origem === "novo") return "-";
  const end = parseBrasiliaDate(q.prior_coverage_end);
  if (!end) return "-";
  const lastFmt = fmtBrasiliaDate(q.prior_coverage_end);
  if (origem === "renovacao") return lastFmt;
  const novoEnd = addMonths(end, 12);
  return `${lastFmt} → ${novoEnd.toLocaleDateString("pt-BR", { timeZone: BRASILIA_TZ })}`;
};

const timeSince = (date) => {
  if (!date) return "-";
  const ref = parseBrasiliaDate(date) || new Date(date);
  const mins = Math.floor((brasiliaNow().getTime() - ref.getTime()) / 60000);
  if (mins < 1) return "agora";
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours}h ${mins % 60}min`;
  return `há ${Math.floor(hours / 24)} dias`;
};

export default function QuoteRequestsQueue({ user, userRole, userMap = {} }) {
  const navigate = useNavigate();
  const isOperator = ["master", "backoffice"].includes(userRole);
  const { requestDeleteConfirmation } = useDeleteGuard();

  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [origemFilter, setOrigemFilter] = useState("all");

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
      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{vencimentoCell(q)}</td>
      <td className="px-4 py-3 text-xs text-muted-foreground">{isOperator ? (userMap[q.salesperson_email] || q.salesperson_name || q.salesperson_email || "-") : (userMap[q.operator_email] || q.operator_name || q.operator_email || "-")}</td>
      <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
      <td className="px-4 py-3 text-xs text-muted-foreground"><div className="flex items-center gap-1"><Clock className="h-3 w-3" />{timeSince(q.sent_to_operator_at || q.created_date)}</div></td>
      <td className="px-4 py-3">
        <div className="flex gap-1.5">
          {action}
          <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => navigate(`/processo-cotacao?id=${q.id}`)}>Abrir processo</Button>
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
              {["Processo", "Cliente", "Ramo", "Origem", "Vencimento", isOperator ? "Vendedor" : "Operador", "Status", "Tempo", ""].map((h) => (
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

  const byOrigem = (qs) => (origemFilter === "all" ? qs : qs.filter((q) => getOrigem(q) === origemFilter));
  const waitMs = (q) => new Date(q.sent_to_operator_at || q.created_date).getTime();
  const byWait = (qs) => [...qs].sort((a, b) => waitMs(a) - waitMs(b));
  // Prioridade da fila: NOVO > RECUPERAÇÃO > RENOVAÇÃO; dentro da mesma origem,
  // o que espera há mais tempo vem primeiro.
  const byPriority = (qs) => [...qs].sort((a, b) => {
    const oa = ORIGEM_ORDER[getOrigem(a)] ?? 9;
    const ob = ORIGEM_ORDER[getOrigem(b)] ?? 9;
    if (oa !== ob) return oa - ob;
    return waitMs(a) - waitMs(b);
  });
  // Universo da fila "Cotações Solicitadas": somente processos efetivamente
  // exibidos nas seções (disponíveis + atribuídos a mim + enviados + transmissão
  // + apólices emitidas). Os contadores dos pills de Origem derivam deste
  // conjunto — e não do total de cotações do sistema.
  // A fila "Cotações Solicitadas" mostra apenas o que está de fato aguardando
  // atribuição (Disponíveis) + os estágios de transmissão/apólice (que não têm
  // aba própria). Cotações em cotação/negociação saem daqui e passam a aparecer
  // na aba "Todas" (grupo Em Cotação) e "Em Negociação".
  const QUEUE_STATUSES = ["aguardando_atribuicao","aguardando_transmissao","atribuida_transmissao","em_transmissao","pendencia_transmissao","transmitida","apolice_emitida"];
  const queueQuotes = isOperator
    ? quotes.filter((q) => {
        if (!QUEUE_STATUSES.includes(q.status)) return false;
        if (q.status === "aguardando_atribuicao" && !q.operator_email) return true;
        if (q.status === "aguardando_transmissao" && !q.transmission_operator_email) return true;
        if (q.status === "apolice_emitida") return true;
        return q.operator_email === user?.email || q.transmission_operator_email === user?.email;
      })
    : quotes.filter((q) => VENDOR_SOLICITADAS_STATUSES.includes(q.status));
  const ORIGEM_FILTERS = [
    { key: "all", label: "Todas as origens" },
    { key: "novo", label: "COTAÇÃO NOVO" },
    { key: "recuperacao", label: "COTAÇÃO PARA RECUPERAÇÃO" },
    { key: "renovacao", label: "COTAÇÃO PARA RENOVAÇÃO" },
  ];
  const renderOrigemFilter = () => (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground mr-1">Origem:</span>
      {ORIGEM_FILTERS.map((o) => {
        const count = o.key === "all" ? queueQuotes.length : queueQuotes.filter((q) => getOrigem(q) === o.key).length;
        return (
          <button
            key={o.key}
            onClick={() => setOrigemFilter(o.key)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium border transition-colors",
              origemFilter === o.key ? "bg-primary text-primary-foreground border-primary" : "bg-card text-muted-foreground border-border hover:text-foreground"
            )}
          >
            {o.label}
            <span className={cn(
              "inline-flex items-center justify-center min-w-[16px] h-4 px-1 text-[10px] rounded-full",
              origemFilter === o.key ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground"
            )}>{count}</span>
          </button>
        );
      })}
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
    return (
      <div className="space-y-4">
        {renderOrigemFilter()}
        <Table rows={byOrigem(queueQuotes)} />
      </div>
    );
  }

  const disponiveis = byPriority(byOrigem(queueQuotes.filter((q) => q.status === "aguardando_atribuicao" && !q.operator_email)));
  const transmDisponiveis = byOrigem(queueQuotes.filter((q) => q.status === "aguardando_transmissao" && !q.transmission_operator_email));
  const transmMinhas = byOrigem(queueQuotes.filter((q) => q.transmission_operator_email === user?.email && ["atribuida_transmissao", "em_transmissao", "pendencia_transmissao", "transmitida"].includes(q.status)));
  const transmConcluidas = byOrigem(queueQuotes.filter((q) => q.status === "apolice_emitida"));

  const Section = ({ title, rows, actionFor }) => {
    if (!rows || rows.length === 0) return null;
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <Table rows={rows} actionFor={actionFor} />
      </div>
    );
  };

  const hasAny = [disponiveis, transmDisponiveis, transmMinhas, transmConcluidas].some((r) => r.length > 0);

  return (
    <div className="space-y-6">
      {renderOrigemFilter()}
      <Section title="Disponíveis" rows={disponiveis} actionFor={(q) => (
        <Button size="sm" disabled={busyId === q.id} onClick={() => assignToMe(q.id)} className="bg-primary text-primary-foreground h-7 px-2 text-xs">
          {busyId === q.id ? "Atribuindo..." : "ATRIBUIR PARA MIM"}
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