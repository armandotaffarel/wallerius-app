import { useState, useEffect, useMemo } from "react";
import { BellRing, AlertOctagon, CheckCircle2, Clock, Shield, ChevronRight } from "lucide-react";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import { base44 } from "@/api/base44Client";
import { generateAlerts, DEFAULT_ALERT_RULES, fmtBRL } from "@/lib/salesCentralData";
import { useToast } from "@/components/ui/use-toast";

const PRIORITY_STYLES = {
  critico: "bg-destructive/15 text-destructive border-destructive/30",
  alta: "bg-chart-5/15 text-chart-5 border-chart-5/30",
  atencao: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  informativo: "bg-muted text-muted-foreground border-border",
};

export default function AlertasTab({ base, vendedores }) {
  const [alerts, setAlerts] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("aberto");
  const { toast } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const [al, rl] = await Promise.all([
          base44.entities.SalesAlert.list("-raised_at", 500).catch(() => []),
          base44.entities.SalesAlertRule.list("rule_type", 50).catch(() => []),
        ]);
        setAlerts(al);
        setRules(rl.length ? rl : DEFAULT_ALERT_RULES);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const newAlerts = useMemo(() => {
    const generated = generateAlerts(base, vendedores, alerts, rules);
    return generated;
  }, [base, vendedores, alerts, rules]);

  const allOpen = useMemo(() => {
    const open = alerts.filter((a) => a.status === "aberto");
    const existingKeys = new Set(open.map((a) => a.dedup_key));
    const fresh = newAlerts.filter((a) => !existingKeys.has(a.dedup_key));
    return [...fresh, ...open].sort((a, b) => {
      const order = { critico: 0, alta: 1, atencao: 2, informativo: 3 };
      return (order[a.priority] || 9) - (order[b.priority] || 9);
    });
  }, [alerts, newAlerts]);

  const resolved = useMemo(() => alerts.filter((a) => a.status === "resolvido"), [alerts]);

  const filtered = filter === "aberto" ? allOpen : filter === "resolvido" ? resolved : allOpen;

  const persistNew = async () => {
    const existingKeys = new Set(alerts.map((a) => a.dedup_key));
    const fresh = newAlerts.filter((a) => !existingKeys.has(a.dedup_key));
    if (fresh.length === 0) return;
    try {
      const created = await base44.entities.SalesAlert.bulkCreate(fresh);
      setAlerts((prev) => [...created, ...prev]);
      toast({ title: `${fresh.length} novo(s) alerta(s) registrado(s)` });
    } catch (e) {
      toast({ title: "Erro ao registrar alertas", variant: "destructive" });
    }
  };

  const resolve = async (alert, status = "resolvido") => {
    if (alert.id) {
      await base44.entities.SalesAlert.update(alert.id, {
        status,
        resolved_at: new Date().toISOString(),
      });
      setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, status } : a)));
    } else {
      const created = await base44.entities.SalesAlert.create({
        ...alert,
        status,
        resolved_at: new Date().toISOString(),
      });
      setAlerts((prev) => [created, ...prev]);
    }
  };

  const toggleRule = async (rule) => {
    const updated = { ...rule, is_active: !rule.is_active, updated_at: new Date().toISOString() };
    if (rule.id) {
      await base44.entities.SalesAlertRule.update(rule.id, updated);
    } else {
      const created = await base44.entities.SalesAlertRule.create(updated);
      updated.id = created.id;
    }
    setRules((prev) => prev.map((r) => (r.rule_type === rule.rule_type ? updated : r)));
  };

  const byCategory = useMemo(() => {
    const map = {};
    for (const a of allOpen) {
      map[a.category] = (map[a.category] || 0) + 1;
    }
    return map;
  }, [allOpen]);

  if (loading) {
    return <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 flex-1">
          <SalesCentralKpi icon={BellRing} label="Alertas Abertos" value={String(allOpen.length)} tone="red" />
          <SalesCentralKpi icon={AlertOctagon} label="Críticos" value={String(allOpen.filter((a) => a.priority === "critico").length)} tone="red" />
          <SalesCentralKpi icon={CheckCircle2} label="Resolvidos" value={String(resolved.length)} tone="green" />
          <SalesCentralKpi icon={Shield} label="Regras Ativas" value={String(rules.filter((r) => r.is_active).length)} tone="blue" sub={`${rules.length} regras`} />
        </div>
        <button onClick={persistNew} className="ml-3 h-9 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 shrink-0">
          Registrar {newAlerts.length} novo(s)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Central de Alertas */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-soft overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h3 className="text-sm font-heading font-semibold flex items-center gap-2"><BellRing className="h-4 w-4 text-destructive" /> Central de Alertas</h3>
            <div className="flex items-center gap-1 bg-muted/60 rounded-lg p-0.5">
              {["aberto", "resolvido"].map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={`px-2.5 py-1 rounded text-xs font-medium capitalize ${filter === f ? "bg-card shadow-soft text-foreground" : "text-muted-foreground"}`}>{f === "aberto" ? "Abertos" : "Resolvidos"}</button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-border/60 max-h-[500px] overflow-y-auto kanban-scrollbar">
            {filtered.map((a, i) => (
              <div key={a.id || a.dedup_key || i} className="px-4 py-3 flex items-start gap-3 hover:bg-muted/30">
                <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border uppercase shrink-0 mt-0.5 ${PRIORITY_STYLES[a.priority] || PRIORITY_STYLES.informativo}`}>{a.priority}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{a.rule_label}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{a.context_label} · {a.vendedor_name || "Equipe"}</p>
                </div>
                {a.status === "aberto" && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => resolve(a, "ignorado")} className="text-[11px] text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded hover:bg-muted">Ignorar</button>
                    <button onClick={() => resolve(a, "resolvido")} className="text-[11px] text-secondary hover:text-secondary/80 px-1.5 py-0.5 rounded hover:bg-secondary/10 font-medium">Resolver</button>
                  </div>
                )}
                {a.status === "resolvido" && <span className="text-[11px] text-secondary shrink-0">✓ Resolvido</span>}
              </div>
            ))}
            {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-10">Nenhum alerta {filter === "aberto" ? "aberto" : "resolvido"}. 🎉</p>}
          </div>
        </div>

        <div className="space-y-4">
          {/* Resumo por tipo */}
          <div className="bg-card border border-border rounded-xl shadow-soft p-4">
            <h3 className="text-sm font-heading font-semibold mb-3">Resumo por Tipo</h3>
            <div className="space-y-2">
              {Object.entries(byCategory).map(([cat, count]) => (
                <div key={cat} className="flex items-center justify-between">
                  <span className="text-xs font-medium capitalize text-muted-foreground">{cat}</span>
                  <span className="text-sm font-semibold">{count}</span>
                </div>
              ))}
              {Object.keys(byCategory).length === 0 && <p className="text-xs text-muted-foreground text-center py-2">Sem alertas abertos.</p>}
            </div>
          </div>

          {/* Regras ativas */}
          <div className="bg-card border border-border rounded-xl shadow-soft p-4">
            <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><Shield className="h-4 w-4 text-primary" /> Regras de Alerta</h3>
            <div className="space-y-2 max-h-[280px] overflow-y-auto kanban-scrollbar">
              {rules.map((r) => (
                <div key={r.rule_type} className="flex items-center justify-between gap-2 py-1.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate">{r.label}</p>
                    <p className="text-[10px] text-muted-foreground capitalize">{r.priority} · {r.category}</p>
                  </div>
                  <button
                    onClick={() => toggleRule(r)}
                    className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${r.is_active ? "bg-secondary" : "bg-muted"}`}
                  >
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${r.is_active ? "left-4" : "left-0.5"}`} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}