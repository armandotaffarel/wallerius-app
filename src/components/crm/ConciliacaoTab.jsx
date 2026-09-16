import { useState, useEffect } from "react";
import { LinkIcon, AlertTriangle, CheckCircle2, RefreshCw, FileText, Link2, Split, ArrowLeftRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import { Button } from "@/components/ui/button";

// Aba "Conciliação" (master only): diagnóstico de vínculo entre o CRM e os módulos
// antigos (Cotações). Mostra divergências para o master revisar e corrigir.
export default function ConciliacaoTab() {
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

  const s = data?.summary;
  const sections = [
    { key: "orphan_quotes", icon: Split, label: "Cotações com vínculo órfão", desc: "Cotação aponta para oportunidade inexistente", items: data?.orphan_quotes, row: (x) => `Proc. ${x.process_number} · ${x.client_name || "—"} · opp ${x.opportunity_id?.slice(-6)}` },
    { key: "opps_no_quote", icon: FileText, label: "Oportunidades sem cotação", desc: "Prontas/avançadas sem cotação vinculada", items: data?.opps_no_quote, row: (x) => `${x.client_name} · ${x.stage} · ${x.salesperson_name || "—"}` },
    { key: "closed_no_opp", icon: LinkIcon, label: "Fechamentos fora do CRM", desc: "Cotações efetivadas sem vínculo com CRM", items: data?.closed_no_opp, row: (x) => `Proc. ${x.process_number} · ${x.client_name || "—"} · ${x.salesperson_name || "—"}`, link: (x) => x.link },
    { key: "divergent_stage", icon: ArrowLeftRight, label: "Etapa divergente", desc: "Etapa da oportunidade ≠ status da cotação", items: data?.divergent_stage, row: (x) => `${x.client_name} · opp:${x.opp_stage} ≠ esperado:${x.expected_stage} (quote:${x.quote_status})` },
    { key: "duplicate_quotes", icon: AlertTriangle, label: "Cotações duplicadas", desc: "Oportunidade com >1 cotação aberta", items: data?.duplicate_quotes, row: (x) => `${x.client_name} · ${x.open_count} abertas: ${x.process_numbers.join(", ")}` },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Diagnóstico de vínculo CRM ↔ Cotações</p>
        <Button variant="outline" size="sm" onClick={load} disabled={loading} className="h-8 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} /> Atualizar
        </Button>
      </div>

      {loading && <div className="flex items-center justify-center h-40"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>}
      {err && <p className="text-sm text-destructive">Erro: {err}</p>}

      {s && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <SalesCentralKpi icon={FileText} label="Oportunidades" value={String(s.total_opps)} tone="blue" />
            <SalesCentralKpi icon={Link2} label="Cotações Vinculadas" value={String(s.linked_quotes)} sub={`${s.total_quotes} total`} tone="green" />
            <SalesCentralKpi icon={AlertTriangle} label="Divergências" value={String(s.divergences)} tone={s.divergences > 0 ? "red" : "green"} />
            <SalesCentralKpi icon={CheckCircle2} label="Status" value={s.divergences === 0 ? "Conciliado" : "Revisar"} tone={s.divergences === 0 ? "green" : "orange"} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {sections.map((sec) => {
              const items = sec.items || [];
              const Icon = sec.icon;
              return (
                <div key={sec.key} className="bg-card border border-border rounded-xl p-4 shadow-soft">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-sm font-heading font-semibold flex items-center gap-2">
                      <Icon className="h-4 w-4 text-primary" /> {sec.label}
                    </h4>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${items.length > 0 ? "bg-destructive/10 text-destructive" : "bg-secondary/10 text-secondary"}`}>{items.length}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground mb-2">{sec.desc}</p>
                  <div className="space-y-1 max-h-56 overflow-y-auto kanban-scrollbar">
                    {items.slice(0, 30).map((x, i) => (
                      <div key={i} className="text-xs py-1.5 px-2 rounded bg-muted/40 flex items-center justify-between gap-2">
                        <span className="truncate">{sec.row(x)}</span>
                        {sec.link && <a href={sec.link(x)} className="text-primary shrink-0 hover:underline text-[11px]">abrir</a>}
                      </div>
                    ))}
                    {items.length === 0 && <p className="text-[11px] text-muted-foreground text-center py-3">Tudo certo ✓</p>}
                    {items.length > 30 && <p className="text-[11px] text-muted-foreground text-center pt-1">+{items.length - 30} demais...</p>}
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