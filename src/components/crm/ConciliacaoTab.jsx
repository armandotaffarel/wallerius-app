import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { AlertTriangle, CheckCircle2, RefreshCw, FileText, Link2, Split, ArrowLeftRight, Link as LinkIcon } from "lucide-react";
import { base44 } from "@/api/base44Client";
import CrmKpiCard from "@/components/crm/CrmKpiCard";
import { Button } from "@/components/ui/button";

// Diagnóstico de vínculos; fechamentos fora do CRM são exclusivos da gestão.
export default function ConciliacaoTab({ viewAsVendedor = null }) {
  const { user } = useOutletContext() || {};
  const canSeeExternalClosings = ["master", "admin"].includes(user?.role) && !viewAsVendedor;
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);

  const load = async () => {
    setLoading(true); setErr(null);
    try {
      const res = await base44.functions.invoke("crmReconcile", {});
      setData(res?.data || res);
    } catch (e) {
      setErr(String(e?.message || e));
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const s = data?.summary && {
    ...data.summary,
    divergences: data.summary.divergences - (canSeeExternalClosings ? 0 : (data.closed_no_opp?.length || 0)),
  };
  const sections = [
    { key: "orphan_quotes", icon: Split, label: "Cotações com vínculo órfão", desc: "Cotação aponta para oportunidade inexistente", items: data?.orphan_quotes, row: (x) => `Proc. ${x.process_number} · ${x.client_name || "—"} · opp ${x.opportunity_id?.slice(-6)}` },
    { key: "opps_no_quote", icon: FileText, label: "Oportunidades sem cotação", desc: "Prontas ou avançadas sem cotação vinculada", items: data?.opps_no_quote, row: (x) => `${x.client_name} · ${x.stage} · ${x.salesperson_name || "—"}` },
    { key: "closed_no_opp", icon: LinkIcon, label: "Fechamentos fora do CRM", desc: "Cotações efetivadas sem vínculo com o CRM", items: data?.closed_no_opp, row: (x) => `Proc. ${x.process_number} · ${x.client_name || "—"} · ${x.salesperson_name || "—"}`, link: (x) => x.link },
    { key: "divergent_stage", icon: ArrowLeftRight, label: "Etapa divergente", desc: "Etapa da oportunidade diferente do status da cotação", items: data?.divergent_stage, row: (x) => `${x.client_name} · opp: ${x.opp_stage} ≠ esperado: ${x.expected_stage} (quote: ${x.quote_status})` },
    { key: "duplicate_quotes", icon: AlertTriangle, label: "Cotações duplicadas", desc: "Oportunidade com mais de uma cotação aberta", items: data?.duplicate_quotes, row: (x) => `${x.client_name} · ${x.open_count} abertas: ${x.process_numbers.join(", ")}` },
  ];

  return (
    <div className="space-y-5">
      {/* Cabeçalho do diagnóstico */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-heading font-semibold text-foreground">Diagnóstico de vínculo CRM ↔ Cotações</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Verifica a consistência entre oportunidades e processos de cotação.</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-8 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Atualizar
        </Button>
      </div>

      {loading && (
        <div className="flex items-center justify-center h-40">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      )}
      {err && (
        <div className="bg-destructive/5 border border-destructive/20 rounded-xl p-4 text-sm text-destructive">
          Não foi possível carregar o diagnóstico: {err}
        </div>
      )}

      {s && (
        <>
          {/* KPIs no padrão do CRM (barra de acento à esquerda) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <CrmKpiCard icon={FileText} label="Oportunidades" value={String(s.total_opps)} tone="blue" />
            <CrmKpiCard icon={Link2} label="Cotações vinculadas" value={String(s.linked_quotes)} sub={`${s.total_quotes} total`} tone="green" />
            <CrmKpiCard icon={AlertTriangle} label="Divergências" value={String(s.divergences)} tone={s.divergences > 0 ? "red" : "green"} />
            <CrmKpiCard icon={CheckCircle2} label="Status" value={s.divergences === 0 ? "Conciliado" : "Revisar"} tone={s.divergences === 0 ? "green" : "orange"} />
          </div>

          {/* Cards de seção — divergências detalhadas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {sections.filter((sec) => sec.key !== "closed_no_opp" || canSeeExternalClosings).map((sec) => {
              const items = sec.items || [];
              const Icon = sec.icon;
              return (
                <div key={sec.key} className="bg-card border border-border rounded-xl overflow-hidden shadow-soft flex flex-col">
                  <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="h-4 w-4 text-primary shrink-0" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-heading font-semibold text-foreground truncate">{sec.label}</h3>
                        <p className="text-[11px] text-muted-foreground truncate">{sec.desc}</p>
                      </div>
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${items.length > 0 ? "bg-destructive/10 text-destructive" : "bg-secondary/10 text-secondary"}`}>
                      {items.length}
                    </span>
                  </div>
                  <div className="flex-1 max-h-64 overflow-y-auto kanban-scrollbar p-2">
                    {items.length === 0 ? (
                      <div className="flex items-center justify-center h-full min-h-[80px] text-xs text-muted-foreground">
                        Nenhuma divergência encontrada
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {items.slice(0, 30).map((x, i) => (
                          <div key={i} className="text-xs py-1.5 px-2.5 rounded-lg bg-muted/40 flex items-center justify-between gap-2">
                            <span className="truncate text-foreground">{sec.row(x)}</span>
                            {sec.link && (
                              <a href={sec.link(x)} className="text-primary shrink-0 hover:underline text-[11px] font-medium">
                                abrir
                              </a>
                            )}
                          </div>
                        ))}
                        {items.length > 30 && (
                          <p className="text-[11px] text-muted-foreground text-center pt-1">
                            +{items.length - 30} restantes
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}