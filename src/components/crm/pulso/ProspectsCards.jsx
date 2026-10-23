import { useState, useMemo } from "react";
import { Search, ChevronDown, Download, CalendarPlus, Eye, Phone, MessageCircle, FileText, CalendarClock, Users } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { crmToday, productLabels, channelLabels, resultLabels } from "@/lib/crmWorkspace";
import { CRM_STAGES_NEW, STAGE_LEGACY_MAP, normalizeStage, stageLabel, stageColor } from "@/lib/crmStageMap";
import { crmPriority, PRIORITY_STYLES, QUICK_FILTERS, applyQuickFilter } from "@/lib/crmPhases";
import { exportToCsv } from "@/lib/exportCsv";

const CLOSED = ["perdido", "lost", "won"];
const isActive = (o) => !o.is_draft && !CLOSED.includes(o.stage);
const fmtLong = (v) => {
  const d = (v || "").slice(0, 10);
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
};
const lastContact = (o) => {
  const h = o.contact_history || [];
  if (h.length) {
    const last = h[h.length - 1];
    return { desc: resultLabels[last.result] || "Contato registrado", date: last.date, user: last.user_name };
  }
  return { desc: o.last_contact ? "Contato registrado" : "Sem contato registrado", date: o.last_contact || o.updated_date, user: o.salesperson_name };
};

// Prospects em cartões — faixa horizontal de vendedores acima dos cartões,
// filtros rápidos (Todos, Atrasados, Hoje, Sem agendamento, Rascunhos),
// busca e filtro por etapa. Reaproveita os mesmos dados e permissões.
export default function ProspectsCards({ opps, seller, vendedorOptions, onViewAsVendedor, isMaster, onOpen, onQuote, onAgendar, onContact }) {
  const { toast } = useToast();
  const today = crmToday();
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("all");
  const [quick, setQuick] = useState("todos");

  // Contagens por vendedor (ativos) — faixa horizontal.
  const sellerCounts = useMemo(() => {
    const map = {};
    for (const o of opps) if (isActive(o)) map[o.salesperson_email] = (map[o.salesperson_email] || 0) + 1;
    return map;
  }, [opps]);

  const sellerChips = isMaster
    ? [{ email: null, label: "Todos", count: opps.filter(isActive).length }, ...vendedorOptions.map((v) => ({ email: v.email, label: v.label, count: sellerCounts[v.email] || 0 }))]
    : vendedorOptions.map((v) => ({ email: v.email, label: v.label, count: sellerCounts[v.email] || 0 }));

  const sellerScoped = useMemo(() => opps.filter((o) => !seller || o.salesperson_email === seller), [opps, seller]);

  // Contagens dos filtros rápidos no escopo do vendedor.
  const qfCounts = useMemo(() => {
    const c = {};
    for (const f of QUICK_FILTERS) c[f.id] = 0;
    for (const o of sellerScoped) for (const f of QUICK_FILTERS) if (applyQuickFilter(o, f.id, today)) c[f.id]++;
    return c;
  }, [sellerScoped, today]);

  const list = useMemo(() => {
    let arr = sellerScoped.filter((o) => applyQuickFilter(o, quick, today));
    if (stage !== "all") {
      const legacy = Object.entries(STAGE_LEGACY_MAP).filter(([, v]) => v === stage).map(([k]) => k);
      arr = arr.filter((o) => normalizeStage(o.stage) === stage || legacy.includes(o.stage));
    }
    if (search.trim()) {
      const t = search.toLowerCase();
      arr = arr.filter((o) => (o.client_name || "").toLowerCase().includes(t) || (o.city || "").toLowerCase().includes(t) || (o.salesperson_name || "").toLowerCase().includes(t));
    }
    const rank = { alta: 0, media: 1, baixa: 2, none: 3 };
    return arr.sort((a, b) => {
      const pa = crmPriority(a, today), pb = crmPriority(b, today);
      if (rank[pa.level] !== rank[pb.level]) return rank[pa.level] - rank[pb.level];
      return ((a.next_followup || "9999").slice(0, 10) < (b.next_followup || "9999").slice(0, 10) ? -1 : 1);
    });
  }, [sellerScoped, quick, stage, search, today]);

  const handleExport = () => {
    exportToCsv("prospects.csv", list.map((o) => ({
      Prospect: o.client_name || "",
      Municipio: [o.city, o.state].filter(Boolean).join(" / "),
      Ramo: o.ramo || productLabels[o.product] || "",
      Responsavel: o.salesperson_name || "",
      Etapa: stageLabel(o.stage),
      UltimoContato: lastContact(o).desc,
      ProximaAcao: o.next_action || "Agendar primeira visita",
      Retorno: (o.next_followup || "").slice(0, 10),
      Prioridade: crmPriority(o, today).label,
    })));
  };

  return (
    <div className="space-y-4">
      {/* Faixa horizontal de vendedores */}
      {sellerChips.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-3">
          <div className="flex items-center gap-2 mb-2 px-1">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">Carteira</span>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {sellerChips.map((c) => {
              const activeChip = (c.email || null) === (seller || null);
              return (
                <button
                  key={c.label + (c.email || "all")}
                  onClick={() => onViewAsVendedor?.(c.email)}
                  className={`shrink-0 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer ${activeChip ? "bg-primary text-primary-foreground border-primary" : "bg-background text-foreground border-border hover:bg-muted/60"}`}
                >
                  {c.label}
                  <span className={`text-[11px] rounded-full px-1.5 py-0.5 ${activeChip ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground"}`}>{c.count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filtros rápidos + busca + etapa + exportar */}
      <div className="flex flex-col gap-3">
        <div className="flex gap-2 overflow-x-auto pb-1">
          {QUICK_FILTERS.map((f) => {
            const active = quick === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setQuick(f.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors cursor-pointer ${active ? "bg-foreground text-background border-foreground" : "bg-card text-foreground border-border hover:bg-muted/60"}`}
              >
                {f.label}
                <span className={`text-[11px] rounded-full px-1.5 py-0.5 ${active ? "bg-background/20" : "bg-muted text-muted-foreground"}`}>{qfCounts[f.id] || 0}</span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, município ou responsável..."
              className="w-full rounded-md border border-border bg-card pl-9 pr-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            />
          </div>
          <div className="relative">
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="appearance-none rounded-md border border-border bg-card pl-3 pr-8 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="all">Todas as etapas</option>
              {CRM_STAGES_NEW.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          </div>
          <button onClick={handleExport} className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm text-foreground hover:bg-muted/40">
            <Download className="h-4 w-4" /> Exportar
          </button>
        </div>
      </div>

      {/* Cartões */}
      {list.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">Nenhum prospect neste filtro.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {list.map((o) => {
            const prio = crmPriority(o, today);
            const ps = PRIORITY_STYLES[prio.level];
            const lc = lastContact(o);
            const initial = (o.client_name || "?").trim().charAt(0).toUpperCase();
            return (
              <article key={o.id} onClick={() => onOpen(o)} className="rounded-xl border border-border bg-card p-4 hover:border-primary/40 hover:shadow-soft transition-all cursor-pointer flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <span className="h-10 w-10 rounded-lg bg-muted text-foreground font-semibold flex items-center justify-center shrink-0">{initial}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-foreground truncate">{o.client_name}</p>
                    <p className="text-xs text-muted-foreground truncate">{[o.city, o.state].filter(Boolean).join(" / ") || "—"}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium shrink-0" style={{ borderColor: stageColor(o.stage), color: stageColor(o.stage), backgroundColor: `${stageColor(o.stage)}14` }}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: stageColor(o.stage) }} />
                    {stageLabel(o.stage)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                  <div><p className="text-muted-foreground">Ramo</p><p className="text-foreground truncate">{o.ramo || productLabels[o.product] || "A identificar"}</p></div>
                  <div><p className="text-muted-foreground">Responsável</p><p className="text-foreground truncate">{o.salesperson_name || "Sem responsável"}</p></div>
                  <div><p className="text-muted-foreground">Último contato</p><p className="text-foreground truncate">{lc.desc} · {fmtLong(lc.date) || "—"}</p></div>
                  <div><p className="text-muted-foreground">Próxima ação</p><p className="text-foreground truncate">{o.next_action || "Agendar primeira visita"}</p></div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="min-w-0">
                    <p className="text-[11px] text-muted-foreground">Próximo retorno</p>
                    <p className="text-sm font-medium text-foreground capitalize">{fmtLong(o.next_followup) || "Sem data"}</p>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs ${ps.bg} ${ps.text} ${ps.border}`} title={prio.reason}>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: prio.color }} />
                    {prio.label}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1 border-t border-border/60" onClick={(e) => e.stopPropagation()}>
                  <button onClick={() => onOpen(o)} className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 border border-primary/20 px-3 h-8 text-xs font-medium text-primary hover:bg-primary/20 cursor-pointer"><Eye className="h-3.5 w-3.5" /> Ficha</button>
                  <button onClick={() => onContact(o)} className="inline-flex items-center gap-1.5 rounded-md border border-border h-8 px-3 text-xs text-foreground hover:bg-muted cursor-pointer"><Phone className="h-3.5 w-3.5" /> Contato</button>
                  <button onClick={() => onAgendar(o)} className="inline-flex items-center justify-center rounded-md border border-border h-8 w-8 text-foreground hover:bg-muted cursor-pointer" title="Agendar"><CalendarPlus className="h-3.5 w-3.5" /></button>
                  {o.quotation_id ? (
                    <button onClick={() => onQuote(o)} className="inline-flex items-center justify-center rounded-md border border-border h-8 w-8 text-foreground hover:bg-muted cursor-pointer" title="Acompanhar cotação"><FileText className="h-3.5 w-3.5" /></button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <div className="text-xs text-muted-foreground px-1">{list.length} registros · Prioridade calculada pelo próximo passo (fuso America/Sao_Paulo)</div>
    </div>
  );
}