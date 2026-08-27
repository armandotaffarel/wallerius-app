import { useMemo, useState } from "react";
import {
  Store, Search, ArrowUp, ArrowDown, ArrowUpDown, CircleDot, Inbox,
  CheckCircle2, XCircle, Clock, Handshake
} from "lucide-react";
import {
  MERCADO_STATUS, MERCADO_STATUS_LABEL, fmtDate, fmtBRL, daysRemaining
} from "@/lib/renovationConstants";
import { Input } from "@/components/ui/input";
import StatCard from "@/components/shared/StatCard";

// Mapa de cor por status do mercado (reserva → verde, propostas → âmbar, negativas → vermelho).
const STATUS_TONE = {
  nao_iniciada: { dot: "bg-muted-foreground", text: "text-muted-foreground", chip: "bg-muted text-muted-foreground border-border" },
  reserva_solicitada: { dot: "bg-chart-2", text: "text-chart-2", chip: "bg-chart-2/10 text-chart-2 border-chart-2/30" },
  mercado_reservado: { dot: "bg-chart-2", text: "text-chart-2", chip: "bg-chart-2/15 text-chart-2 border-chart-2/40" },
  mercado_bloqueado: { dot: "bg-destructive", text: "text-destructive", chip: "bg-destructive/10 text-destructive border-destructive/30" },
  cotacao_enviada: { dot: "bg-primary", text: "text-primary", chip: "bg-primary/10 text-primary border-primary/30" },
  aguardando_analise: { dot: "bg-primary", text: "text-primary", chip: "bg-primary/10 text-primary border-primary/30" },
  info_adicional_solicitada: { dot: "bg-chart-3", text: "text-chart-3", chip: "bg-chart-3/10 text-chart-3 border-chart-3/30" },
  pendencia_respondida: { dot: "bg-primary", text: "text-primary", chip: "bg-primary/10 text-primary border-primary/30" },
  em_subscricao: { dot: "bg-primary", text: "text-primary", chip: "bg-primary/10 text-primary border-primary/30" },
  aceite_tecnico: { dot: "bg-chart-2", text: "text-chart-2", chip: "bg-chart-2/15 text-chart-2 border-chart-2/40" },
  proposta_recebida: { dot: "bg-chart-3", text: "text-chart-3", chip: "bg-chart-3/15 text-chart-3 border-chart-3/40" },
  negativa: { dot: "bg-destructive", text: "text-destructive", chip: "bg-destructive/10 text-destructive border-destructive/30" },
  desistencia: { dot: "bg-destructive", text: "text-destructive", chip: "bg-destructive/10 text-destructive border-destructive/30" },
};
const toneFor = (k) => STATUS_TONE[k] || STATUS_TONE.nao_iniciada;

// Aba "Reservas de Mercado" — lista dedicada, visualmente destacada,
// que aplaina (flatten) todas as entradas de mercado_segurador dos processos ativos.
export default function ReservasMercadoTab({ renovations, onOpen }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ativo");
  const [sortKey, setSortKey] = useState("market_reservation_date");
  const [sortDir, setSortDir] = useState("asc");

  const rows = useMemo(() => {
    const out = [];
    for (const r of renovations) {
      if (statusFilter !== "all" && r.status_geral !== statusFilter) continue;
      for (const m of r.mercado_segurador || []) {
        out.push({
          renovation_id: r.id,
          process_number: r.process_number,
          client_name: r.client_name,
          due_date: r.due_date,
          days: r.days ?? daysRemaining(r.due_date),
          market_id: m.id,
          insurer_name: m.insurer_name,
          contact: m.contact,
          market_reservation_date: m.market_reservation_date || "",
          deadline: m.deadline || "",
          status: m.status || "nao_iniciada",
          premium: m.premium,
          commission: m.commission,
          proposal_number: m.proposal_number,
          last_return_date: m.last_return_date || "",
          notes: m.notes,
        });
      }
    }
    return out;
  }, [renovations, statusFilter]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    if (!s) return rows;
    return rows.filter((r) =>
      `${r.process_number} ${r.client_name} ${r.insurer_name} ${r.contact} ${r.proposal_number}`
        .toLowerCase().includes(s)
    );
  }, [rows, search]);

  const sorted = useMemo(() => {
    const dir = sortDir === "asc" ? 1 : -1;
    const val = (r) => {
      if (sortKey === "days") return r.days == null ? Infinity : r.days;
      return r[sortKey] || "";
    };
    return [...filtered].sort((a, b) => {
      const av = val(a), bv = val(b);
      if (av === bv) return 0;
      return av > bv ? dir : -dir;
    });
  }, [filtered, sortKey, sortDir]);

  const onSort = (key) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const Count = ({ items, Icon, color }) => (
    <StatCard icon={Icon} label={items.length === 0 ? "—" : String(items.length)} value={items.length === 0 ? "0" : ""}
      sub="" color={color} />
  );

  const kpi = useMemo(() => {
    const active = rows.filter((r) => true);
    return {
      total: rows.length,
      reservadas: rows.filter((r) => ["reserva_solicitada", "mercado_reservado"].includes(r.status)).length,
      bloqueadas: rows.filter((r) => r.status === "mercado_bloqueado").length,
      emAnalise: rows.filter((r) => ["aguardando_analise", "info_adicional_solicitada", "em_subscricao", "cotacao_enviada", "pendencia_respondida"].includes(r.status)).length,
      propostas: rows.filter((r) => ["proposta_recebida", "aceite_tecnico"].includes(r.status)).length,
      negativas: rows.filter((r) => ["negativa", "desistencia"].includes(r.status)).length,
    };
  }, [rows]);

  const SortHead = ({ k, label, className = "" }) => (
    <th className={`px-3 py-2.5 font-semibold uppercase tracking-wide ${className}`}>
      <button type="button" onClick={() => onSort(k)} className="inline-flex items-center gap-1 hover:text-primary transition-colors">
        {label}
        {sortKey === k ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />) : <ArrowUpDown className="h-3 w-3 opacity-40" />}
      </button>
    </th>
  );

  return (
    <div className="space-y-5">
      {/* Banner destacado — separado visualmente das demais abas */}
      <div className="rounded-xl border border-chart-2/30 bg-chart-2/5 p-4 flex items-start gap-3 shadow-soft">
        <div className="h-10 w-10 rounded-lg bg-chart-2/15 flex items-center justify-center shrink-0">
          <Store className="h-5 w-5 text-chart-2" />
        </div>
        <div className="flex-1">
          <h2 className="text-sm font-semibold text-chart-2">Reservas de Mercado</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Acompanhamento dedicado de cada seguradora reservada nos processos ativos.
            Atualize o status abrindo o processo correspondente.
          </p>
        </div>
        <div className="text-right shrink-0">
          <div className="text-2xl font-heading font-bold text-chart-2 leading-none">{kpi.total}</div>
          <div className="text-[10px] uppercase tracking-wide text-muted-foreground mt-1">reservas ativas</div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        <StatCard icon={Handshake} label="Reservadas" value={kpi.reservadas} sub="no mercado" color="secondary" />
        <StatCard icon={Clock} label="Em análise" value={kpi.emAnalise} sub="aguardando retorno" color="primary" />
        <StatCard icon={CheckCircle2} label="Propostas" value={kpi.propostas} sub="recebidas / aceite" color="chart3" />
        <StatCard icon={XCircle} label="Negativas" value={kpi.negativas} sub="negativa / desistência" color="destructive" />
        <StatCard icon={CircleDot} label="Bloqueadas" value={kpi.bloqueadas} sub="mercado bloqueado" color="chart4" />
      </div>

      {/* Barra de controles */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por processo, cliente, seguradora, contato..."
            className="pl-8"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 rounded-md border border-input bg-transparent text-sm px-2"
        >
          <option value="ativo">Apenas ativos</option>
          <option value="all">Todos os status</option>
          <option value="renovado">Renovado</option>
          <option value="nao_renovado">Não renovado</option>
          <option value="cancelado">Cancelado</option>
        </select>
      </div>

      {/* Tabela aplainada de reservas de mercado */}
      {sorted.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-10 text-center text-sm text-muted-foreground">
          <Inbox className="h-6 w-6 mx-auto mb-2 text-muted-foreground/60" />
          Nenhuma reserva de mercado encontrada com os filtros atuais.
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-x-auto shadow-soft">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border bg-muted/40">
                <SortHead k="client_name" label="Cliente" />
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Processo</th>
                <SortHead k="insurer_name" label="Seguradora" />
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Contato</th>
                <SortHead k="market_reservation_date" label="Reserva em" />
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Prazo reserva</th>
                <SortHead k="status" label="Status do mercado" />
                <SortHead k="premium" label="Prêmio" className="text-right" />
                <th className="px-3 py-2.5 font-semibold uppercase tracking-wide">Últ. retorno</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((r) => {
                const t = toneFor(r.status);
                const overdue = r.deadline && daysRemaining(r.deadline) < 0;
                return (
                  <tr
                    key={`${r.renovation_id}-${r.market_id}`}
                    onClick={() => onOpen(r.renovation_id)}
                    className="border-b border-border/50 last:border-0 hover:bg-accent/40 cursor-pointer transition-colors"
                  >
                    <td className="px-3 py-2.5 font-medium max-w-[180px] truncate">{r.client_name || "—"}</td>
                    <td className="px-3 py-2.5 font-mono text-muted-foreground whitespace-nowrap">{r.process_number}</td>
                    <td className="px-3 py-2.5 font-medium max-w-[150px] truncate">
                      <span className="inline-flex items-center gap-1.5">
                        <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
                        {r.insurer_name || "—"}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground max-w-[140px] truncate">{r.contact || "—"}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{fmtDate(r.market_reservation_date)}</td>
                    <td className={`px-3 py-2.5 whitespace-nowrap ${overdue ? "text-destructive font-semibold" : "text-muted-foreground"}`}>
                      {fmtDate(r.deadline)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${t.chip}`}>
                        {MERCADO_STATUS_LABEL[r.status] || r.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{r.premium ? fmtBRL(r.premium) : "—"}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-muted-foreground">{fmtDate(r.last_return_date)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}