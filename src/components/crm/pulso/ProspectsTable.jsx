import { useState } from "react";
import { Search, ChevronDown, Download, CalendarPlus, FileText, Eye, CalendarClock, FileSearch, Archive } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import useCrmRecords from "@/hooks/useCrmRecords";
import { crmScope, combineCrmQuery, situationOf, situationLabels, productLabels, resultLabels, crmDate, terminalStages } from "@/lib/crmWorkspace";
import { normalizeStage, stageLabel, stageColor, CRM_STAGES_NEW, STAGE_LEGACY_MAP } from "@/lib/crmStageMap";
import { exportToCsv } from "@/lib/exportCsv";
import CrmRemarcarDialog from "@/components/crm/CrmRemarcarDialog";

// Prospects — lista única de clientes e oportunidades no padrão visual da
// referência. Toolbar enxuta (busca, etapa, arquivados, exportar) + tabela
// com próx. passo e prioridade. Mesma fonte de dados (useCrmRecords).
const ARCHIVED_STAGES = ["perdido", "lost", "won", "emissao"];
const fmtLong = (v) => {
  const d = (v || "").slice(0, 10);
  if (!d) return "";
  const dt = new Date(d + "T00:00:00");
  return dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");
};

function priorityOf(o, hoje) {
  const d = (o.next_followup || "").slice(0, 10);
  if (d && d < hoje) return { label: "Alta", color: "#eab308" };
  if (d === hoje) return { label: "Média", color: "#3b82f6" };
  if (d) return { label: "Média", color: "#3b82f6" };
  return { label: "Baixa", color: "#a0aec0" };
}

export default function ProspectsTable({ user, seller, onOpen, onAgendar, onQuote }) {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("all");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [remarcar, setRemarcar] = useState(null);
  const [archivingId, setArchivingId] = useState(null);
  const hoje = (new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date()));

  const handleQuickArchive = async (o) => {
    if (!confirm(`Arquivar o prospect "${o.client_name}"? Ele sairá da lista ativa.`)) return;
    setArchivingId(o.id);
    try {
      await base44.entities.CRMOpportunity.update(o.id, { stage: "perdido", loss_reason: "Arquivado pelo vendedor", agenda_concluded: true });
      toast({ title: "Prospect arquivado", description: "O registro foi preservado e pode ser reaberto editando a etapa." });
      data.refresh?.();
    } catch (e) {
      toast({ title: "Erro ao arquivar", description: e?.message || "", variant: "destructive" });
    } finally {
      setArchivingId(null);
    }
  };

  const scope = crmScope(user, seller, search);
  const clauses = [scope];
  // A etapa selecionada precisa cobrir registros legados que normalizam para ela.
  if (stage !== "all") {
    const legacyKeys = Object.entries(STAGE_LEGACY_MAP).filter(([, v]) => v === stage).map(([k]) => k);
    clauses.push({ stage: { $in: [stage, ...legacyKeys] } });
  }
  if (!includeArchived) clauses.push({ stage: { $nin: ARCHIVED_STAGES } });
  const query = combineCrmQuery(...clauses);
  const data = useCrmRecords(query);

  const lastRecord = (o) => {
    const history = o.contact_history || [];
    if (history.length) {
      const last = history[history.length - 1];
      return { desc: resultLabels[last.result] || "Contato registrado", date: last.date, user: last.user_name };
    }
    return { desc: o.last_contact ? "Contato registrado" : "Sem contato registrado", date: o.last_contact || o.updated_date, user: o.salesperson_name };
  };

  const handleExport = () => {
    exportToCsv("prospects.csv", data.rows.map((o) => ({
      Prospect: o.client_name || "",
      Contato: o.client_phone || "",
      Municipio: [o.city, o.state].filter(Boolean).join(" / "),
      Ramo: o.ramo || productLabels[o.product] || "",
      Etapa: stageLabel(o.stage),
      Situacao: situationLabels[situationOf(o)] || "",
      UltimoRegistro: lastRecord(o).desc,
      ProximoPasso: o.next_action || "Agendar primeira visita",
      Retorno: (o.next_followup || "").slice(0, 10),
    })));
  };

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center gap-3 p-4 border-b border-border">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome, contato ou município..."
            className="w-full rounded-md border border-border bg-transparent pl-9 pr-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          />
        </div>
        <div className="relative">
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            className="appearance-none rounded-md border border-border bg-transparent pl-3 pr-8 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="all">Todas as etapas</option>
            {CRM_STAGES_NEW.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-muted-foreground select-none">
          <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} className="h-4 w-4 rounded border-border" />
          Incluir arquivados
        </label>
        <button onClick={handleExport} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-foreground hover:bg-muted/40">
          <Download className="h-4 w-4" /> Exportar
        </button>
      </div>

      {/* Tabela */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] text-sm">
          <thead className="bg-muted/30">
            <tr>
              {["Prospect / Contato", "Município / Ramo", "Etapa / Situação", "Último registro", "Próximo passo", "Prioridade", "Ações"].map((h, i) => (
                <th key={h} className={`px-4 py-3 text-left text-[10px] uppercase tracking-wider text-muted-foreground font-medium ${i === 6 ? "sticky right-0 bg-muted/30 z-10" : ""}`}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.rows.map((o) => {
              const sit = situationOf(o);
              const last = lastRecord(o);
              const prio = priorityOf(o, hoje);
              const initial = (o.client_name || "?").trim().charAt(0).toUpperCase();
              return (
                <tr key={o.id} className="border-t border-border/60 hover:bg-primary/5 cursor-pointer group" onClick={() => onOpen(o)}>
                  {/* PROSPECT / CONTATO */}
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-start gap-3">
                      <span className="h-9 w-9 rounded-md bg-muted text-foreground font-semibold flex items-center justify-center shrink-0 group-hover:bg-primary/10">{initial}</span>
                      <div className="min-w-0">
                        <p className="font-medium text-foreground truncate group-hover:text-primary group-hover:underline underline-offset-2">{o.client_name}</p>
                        <p className="text-xs text-muted-foreground truncate">{o.salesperson_name || "Sem responsável"}{o.client_phone ? ` · ${o.client_phone}` : ""}</p>
                      </div>
                    </div>
                  </td>
                  {/* MUNICÍPIO / RAMO */}
                  <td className="px-4 py-3 align-top">
                    <p className="text-foreground">{[o.city, o.state].filter(Boolean).join(" / ") || "—"}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{o.ramo || productLabels[o.product] || "A identificar"}</p>
                  </td>
                  {/* ETAPA / SITUAÇÃO */}
                  <td className="px-4 py-3 align-top">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: stageColor(o.stage) }} />
                      <span className="text-sm font-medium text-foreground">{stageLabel(o.stage)}</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1 pl-[18px]">{situationLabels[sit] || "Em andamento"}</p>
                  </td>
                  {/* ÚLTIMO REGISTRO */}
                  <td className="px-4 py-3 align-top">
                    <p className="text-foreground">{last.desc}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{crmDate(last.date)}{last.user ? ` — ${last.user}` : ""}</p>
                  </td>
                  {/* PRÓXIMO PASSO */}
                  <td className="px-4 py-3 align-top">
                    <p className="text-foreground">{o.next_action || "Agendar primeira visita"}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 capitalize">{fmtLong(o.next_followup) || "Sem data"}</p>
                  </td>
                  {/* PRIORIDADE */}
                  <td className="px-4 py-3 align-top">
                    <span className="inline-flex items-center gap-1.5 text-sm text-foreground">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: prio.color }} />
                      {prio.label}
                    </span>
                  </td>
                  {/* AÇÕES */}
                  <td className="px-4 py-3 align-top cursor-default sticky right-0 bg-card z-10 group-hover:bg-primary/5" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center gap-2">
                      <button onClick={() => onOpen(o)} className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 border border-primary/20 px-3 h-9 text-xs font-medium text-primary hover:bg-primary/20 transition-colors cursor-pointer" title="Abrir ficha do prospect">
                        <Eye className="h-4 w-4" /> Ficha
                      </button>
                      <button onClick={() => onAgendar(o)} className="inline-flex items-center justify-center rounded-md border border-border h-9 w-9 text-foreground hover:bg-muted hover:border-muted-foreground/30 transition-colors cursor-pointer" title="Agendar visita/contato">
                        <CalendarPlus className="h-4 w-4" />
                      </button>
                      <button onClick={() => setRemarcar({ type: "opportunity", id: o.id, client_name: o.client_name, current_date: o.next_followup })} className="inline-flex items-center justify-center rounded-md border border-border h-9 w-9 text-foreground hover:bg-muted hover:border-muted-foreground/30 transition-colors cursor-pointer" title="Remarcar próximo retorno">
                        <CalendarClock className="h-4 w-4" />
                      </button>
                      {o.quotation_id ? (
                        <button onClick={() => onQuote(o)} className="inline-flex items-center justify-center rounded-md border border-border h-9 w-9 text-foreground hover:bg-muted hover:border-muted-foreground/30 transition-colors cursor-pointer" title="Acompanhar cotação">
                          <FileSearch className="h-4 w-4" />
                        </button>
                      ) : (
                        <button onClick={() => onQuote(o)} className="inline-flex items-center justify-center rounded-md border border-border h-9 w-9 text-foreground hover:bg-muted hover:border-muted-foreground/30 transition-colors cursor-pointer" title="Abrir cotação">
                          <FileText className="h-4 w-4" />
                        </button>
                      )}
                      <button onClick={() => handleQuickArchive(o)} disabled={archivingId === o.id} className="inline-flex items-center justify-center rounded-md border border-border h-9 w-9 text-muted-foreground hover:bg-destructive/10 hover:text-destructive hover:border-destructive/40 disabled:opacity-50 transition-colors cursor-pointer" title="Arquivar prospect">
                        <Archive className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {!data.loading && !data.error && !data.rows.length && (
              <tr><td colSpan={7} className="p-10 text-center text-muted-foreground">Nenhum prospect neste filtro.</td></tr>
            )}
            {data.loading && (
              <tr><td colSpan={7} className="p-10 text-center text-muted-foreground">Carregando...</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-border text-xs text-muted-foreground">
        {data.total ?? data.rows.length} registros · Histórico preservado ao arquivar
      </div>

      <CrmRemarcarDialog open={!!remarcar} onOpenChange={(o) => !o && setRemarcar(null)} target={remarcar} onSaved={() => data.refresh?.()} />
    </div>
  );
}