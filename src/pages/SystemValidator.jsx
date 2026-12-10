import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { ScanSearch, Loader2, ShieldCheck, AlertTriangle, Brain, Lightbulb, History, RefreshCw, ExternalLink, Bot, Sparkles, Workflow, Cog, PlusCircle, Database, Wand2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const errStyle = {
  "Sem vendedor": "bg-destructive/10 text-destructive border-destructive/30",
  "Sem revenda": "bg-destructive/10 text-destructive border-destructive/30",
  "Sem vigência": "bg-amber-50 text-amber-700 border-amber-200",
  "Sem comissão": "bg-amber-50 text-amber-700 border-amber-200",
  "Comissão divergente": "bg-amber-50 text-amber-700 border-amber-200",
  "Apólice dessincronizada": "bg-amber-50 text-amber-700 border-amber-200",
};

const catMeta = {
  fluxo: { icon: Workflow, color: "text-primary", bg: "bg-primary/10 border-primary/20" },
  automacao: { icon: Cog, color: "text-chart-4", bg: "bg-chart-4/10 border-chart-4/20" },
  novo_recurso: { icon: PlusCircle, color: "text-chart-3", bg: "bg-chart-3/10 border-chart-3/20" },
  dados: { icon: Database, color: "text-secondary", bg: "bg-secondary/10 border-secondary/20" },
  experiencia: { icon: Wand2, color: "text-chart-5", bg: "bg-chart-5/10 border-chart-5/20" },
};
const impactMeta = {
  alto: "bg-destructive/10 text-destructive",
  media: "bg-amber-50 text-amber-700",
  baixo: "bg-muted text-muted-foreground",
};
const catLabel = { fluxo: "Fluxo", automacao: "Automação", novo_recurso: "Novo recurso", dados: "Dados", experiencia: "Experiência" };

const fmtDateTime = (iso) => {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
};

export default function SystemValidator() {
  const [reports, setReports] = useState([]);
  const [latest, setLatest] = useState(null);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await base44.entities.SystemValidationReport.list("-created_date", 30);
      setReports(list || []);
      setLatest(list?.[0] || null);
    } catch (e) {
      setError(e.message || "Erro ao carregar relatórios.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const run = async () => {
    setRunning(true);
    setError("");
    try {
      const res = await base44.functions.invoke("systemValidator", {});
      if (res?.data?.error) throw new Error(res.data.error);
      await load();
    } catch (e) {
      setError(e.message || "Falha ao executar a validação.");
    } finally {
      setRunning(false);
    }
  };

  // Agrupa error_items por tipo para o resumo
  const errorItems = latest?.error_items || [];
  const errorsByType = errorItems.reduce((acc, it) => {
    (acc[it.error_type] = acc[it.error_type] || []).push(it);
    return acc;
  }, {});
  const uniqueProcesses = new Set(errorItems.map((e) => e.process_number)).size;

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-1 bg-primary rounded-full" />
          <div>
            <h1 className="text-2xl font-heading font-semibold text-foreground tracking-tight flex items-center gap-2">
              <ScanSearch className="h-6 w-6 text-primary" /> Validador do Sistema
            </h1>
            <p className="text-[13px] text-muted-foreground mt-1">
              Validação automática a cada 2h. Aponta processos com erro em cotações, fechamentos, comissões, vendedor e revenda — e leva você direto ao processo pra ajustar.
            </p>
          </div>
        </div>
        <Button onClick={run} disabled={running} className="shrink-0">
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          {running ? "Validando..." : "Validar agora"}
        </Button>
      </div>

      {error && (
        <div className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-lg px-4 py-3">{error}</div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-48"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : !latest ? (
        <div className="bg-card border border-border rounded-xl p-10 text-center shadow-soft">
          <ScanSearch className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhuma validação executada ainda. A automação roda a cada 2h, ou clique em <strong>“Validar agora”</strong>.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {/* Veredito */}
            <div className={cn("rounded-xl p-5 border shadow-soft flex items-center justify-between gap-4",
              uniqueProcesses > 0 ? "bg-amber-50 border-amber-200" : "bg-secondary/10 border-secondary/30")}>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {uniqueProcesses > 0 ? <AlertTriangle className="h-5 w-5 text-amber-600" /> : <ShieldCheck className="h-5 w-5 text-secondary" />}
                  <span className="text-[10px] uppercase tracking-[0.14em] font-medium text-muted-foreground">Veredito</span>
                </div>
                <p className="text-lg font-heading font-semibold text-foreground leading-snug">{latest.veredito_geral}</p>
                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
                  {latest.is_automated && <Bot className="h-3 w-3" />}
                  {latest.run_by_name || latest.run_by_email} · {fmtDateTime(latest.run_at)}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-2xl font-heading font-bold text-foreground">{uniqueProcesses}</p>
                <p className="text-[11px] text-muted-foreground">processo(s) c/ erro</p>
              </div>
            </div>

            {/* Processos com erro (acionável) */}
            {Object.keys(errorsByType).length > 0 ? (
              <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  <h3 className="text-sm font-heading font-semibold text-foreground">Processos com erro — clique para ajustar</h3>
                </div>
                <div className="space-y-4">
                  {Object.entries(errorsByType).map(([type, items]) => (
                    <div key={type}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={cn("text-[10px] font-bold uppercase rounded px-2 py-0.5 border", errStyle[type] || errStyle["Sem vigência"])}>
                          {type}
                        </span>
                        <span className="text-[11px] text-muted-foreground">{items.length} ocorrência(s)</span>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {items.map((it, i) => (
                          <Link
                            key={i}
                            to={it.link || "/cotacoes"}
                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-3 py-2 hover:border-primary/40 hover:bg-primary/5 transition-colors group"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-foreground truncate">{it.process_number || "—"}</p>
                              <p className="text-[11px] text-muted-foreground truncate">{it.client_name || "Sem cliente"}</p>
                            </div>
                            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-card border border-border rounded-xl p-6 shadow-soft flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-secondary" />
                <p className="text-sm text-foreground">Nenhum processo com erro. Cotações, fechamentos, comissões, vendedor e revenda estão alinhados.</p>
              </div>
            )}

            {/* Setores alinhados */}
            {latest.sectors_aligned?.length > 0 && (
              <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
                <div className="flex items-center gap-2 mb-3">
                  <ShieldCheck className="h-4 w-4 text-secondary" />
                  <h3 className="text-sm font-heading font-semibold text-foreground">Setores alinhados</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  {latest.sectors_aligned.map((s) => (
                    <span key={s} className="text-xs font-medium bg-secondary/10 text-secondary border border-secondary/20 rounded-full px-3 py-1">{s}</span>
                  ))}
                </div>
              </div>
            )}

            {/* Sugestões de melhoria e novidades */}
            {latest.improvement_suggestions?.length > 0 && (
              <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
                <div className="flex items-center gap-2 mb-3">
                  <Sparkles className="h-4 w-4 text-chart-3" />
                  <h3 className="text-sm font-heading font-semibold text-foreground">Sugestões de melhoria e novidades</h3>
                  <span className="text-[10px] text-muted-foreground">{latest.improvement_suggestions.length} ideia(s)</span>
                </div>
                <p className="text-[11px] text-muted-foreground mb-3">A IA também propõe melhorias de fluxo, automações e novos recursos — além de corrigir os erros acima.</p>
                <div className="space-y-2.5">
                  {latest.improvement_suggestions.map((s, i) => {
                    const meta = catMeta[s.categoria] || catMeta.fluxo;
                    const Icon = meta.icon;
                    return (
                      <div key={i} className="rounded-lg border border-border bg-muted/20 px-3.5 py-3 hover:border-primary/30 transition-colors">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={cn("inline-flex items-center gap-1 text-[10px] font-bold uppercase rounded px-1.5 py-0.5 border", meta.bg, meta.color)}>
                              <Icon className="h-3 w-3" /> {catLabel[s.categoria] || s.categoria}
                            </span>
                            <p className="text-xs font-semibold text-foreground truncate">{s.titulo}</p>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {s.impacto && <span className={cn("text-[10px] font-bold rounded px-1.5 py-0.5", impactMeta[s.impacto] || "bg-muted text-muted-foreground")}>Impacto {s.impacto}</span>}
                            {s.esforco && <span className="text-[10px] text-muted-foreground border border-border rounded px-1.5 py-0.5">Esforço {s.esforco}</span>}
                          </div>
                        </div>
                        <p className="text-xs text-foreground/85 leading-relaxed">{s.descricao}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Aprendizado + recomendações (colapsável visual) */}
            <div className="grid sm:grid-cols-2 gap-4">
              {latest.learnings?.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
                  <div className="flex items-center gap-2 mb-3">
                    <Brain className="h-4 w-4 text-primary" />
                    <h3 className="text-sm font-heading font-semibold text-foreground">Aprendizado da IA</h3>
                  </div>
                  <ul className="space-y-1.5">
                    {latest.learnings.map((l, i) => (
                      <li key={i} className="text-xs text-foreground/90 leading-relaxed flex gap-2"><span className="text-primary shrink-0">•</span>{l}</li>
                    ))}
                  </ul>
                </div>
              )}
              {latest.recommendations?.length > 0 && (
                <div className="bg-card border border-border rounded-xl p-5 shadow-soft">
                  <div className="flex items-center gap-2 mb-3">
                    <Lightbulb className="h-4 w-4 text-chart-3" />
                    <h3 className="text-sm font-heading font-semibold text-foreground">Recomendações</h3>
                  </div>
                  <ul className="space-y-1.5">
                    {latest.recommendations.map((r, i) => (
                      <li key={i} className="text-xs text-foreground/90 leading-relaxed flex gap-2"><span className="text-chart-3 shrink-0">•</span>{r}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Feed de auditoria */}
          <div className="bg-card border border-border rounded-xl p-5 shadow-soft h-fit">
            <div className="flex items-center gap-2 mb-3">
              <History className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-heading font-semibold text-foreground">Feed de auditoria</h3>
            </div>
            <p className="text-[11px] text-muted-foreground mb-3">A automação roda a cada 2h e registra cada validação aqui.</p>
            <div className="space-y-2 max-h-[560px] overflow-y-auto kanban-scrollbar pr-1">
              {reports.map((r) => {
                const cnt = new Set((r.error_items || []).map((e) => e.process_number)).size;
                return (
                  <button
                    key={r.id}
                    onClick={() => setLatest(r)}
                    className={cn("w-full text-left rounded-lg border px-3 py-2.5 transition-colors",
                      latest?.id === r.id ? "border-primary/40 bg-primary/5" : "border-border hover:bg-accent/40")}
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                        {r.is_automated && <Bot className="h-3 w-3" />}{fmtDateTime(r.run_at)}
                      </span>
                      <span className={cn("text-[10px] font-bold rounded px-1.5 py-0.5", cnt > 0 ? "bg-amber-100 text-amber-700" : "bg-secondary/15 text-secondary")}>
                        {cnt} proc.
                      </span>
                    </div>
                    <p className="text-xs font-medium text-foreground line-clamp-2">{r.veredito_geral}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{r.run_by_name || r.run_by_email}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}