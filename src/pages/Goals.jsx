import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Target, Edit, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";
import GoalFormDialog from "@/components/goals/GoalFormDialog";
import ProducaoTab from "@/components/goals/ProducaoTab";
import { loadGoalBase, computeGoalAchieved } from "@/lib/goalMetrics";

const typeLabels = { weekly: "Semanal", monthly: "Mensal", quarterly: "Trimestral", annual: "Anual" };
const levelLabels = { reseller: "Revenda", salesperson: "Vendedor", operator: "Operador" };
const metricLabels = { premium: "Prêmio (R$)", policies: "Nº Apólices", quotes: "Nº Cotações", conversion: "Taxa Conversão (%)", avg_commission: "Média de Comissão (%)" };

const fmt = (metric, v) => {
  if (metric === "premium") return `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (metric === "avg_commission" || metric === "conversion") return `${Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
  return String(v || 0);
};

// Normaliza as métricas de uma meta: usa metrics[] (multi-seleção) ou cai para
// metric/value únicos (compatibilidade com metas legadas).
const getGoalMetrics = (g) => {
  if (Array.isArray(g.metrics) && g.metrics.length) return g.metrics;
  return g.metric ? [{ metric: g.metric, value: g.value }] : [];
};

export default function Goals() {
  const { userRole } = useOutletContext();
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [measuring, setMeasuring] = useState(false);
  const [achievedMap, setAchievedMap] = useState({});
  const [search, setSearch] = useState("");

  const canManage = userRole === "master" || userRole === "admin_revenda";
  // % de comissão não é visível para revenda/vendedor.
  const canSeeCommission = !["admin_revenda", "revenda", "vendedor"].includes(userRole);
  // Vendedores só veem a própria meta — aba de Produção & Operadores é restrita a gestores.
  const showProducao = canManage || userRole === "backoffice" || userRole === "gestor_grupo";

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Goal.list("-created_date", 200);
    setGoals(data);
    setLoading(false);
    // Mede a produção realizada de cada meta (assíncrono, sem travar a tela).
    setMeasuring(true);
    try {
      const { base, vendedores, claimedPrepostoIds } = await loadGoalBase();
      const map = {};
      for (const g of data) {
        map[g.id] = computeGoalAchieved(base, g, vendedores, claimedPrepostoIds);
      }
      setAchievedMap(map);
    } catch (e) {
      // silencioso — mantém achieved 0
    } finally {
      setMeasuring(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openNew = () => { setEditing(null); setOpen(true); };
  const openEdit = (g) => { setEditing(g); setOpen(true); };

  const handleDelete = async (id) => {
    requestDeleteConfirmation(async () => { await base44.entities.Goal.delete(id); load(); });
  };

  const getPct = (value, achieved) => {
    if (!value) return 0;
    return Math.min(100, Math.round((achieved / value) * 100));
  };

  const filtered = goals.filter((g) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (g.target_name || "").toLowerCase().includes(s) || (levelLabels[g.level] || "").toLowerCase().includes(s);
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Metas</h1>
          <p className="text-sm text-muted-foreground mt-1">{goals.length} metas cadastradas</p>
        </div>
        <div className="flex items-center gap-2">
          <Input
            placeholder="Buscar meta..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-56 bg-muted/50"
          />
          {canManage && (
            <Button onClick={openNew} className="bg-primary text-primary-foreground">
              <Plus className="h-4 w-4 mr-2" /> Nova Meta
            </Button>
          )}
        </div>
      </div>

      <Tabs defaultValue="metas">
        <TabsList>
          <TabsTrigger value="metas">Metas</TabsTrigger>
          {showProducao && <TabsTrigger value="producao">Produção & Operadores</TabsTrigger>}
        </TabsList>

        <TabsContent value="metas" className="mt-4">
          {loading ? (
            <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
          ) : goals.length === 0 ? (
            <div className="bg-card border border-border rounded-xl p-12 text-center">
              <Target className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">Nenhuma meta cadastrada ainda</p>
              {canManage && (
                <Button onClick={openNew} className="mt-4 bg-primary text-primary-foreground">Criar primeira meta</Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((g) => {
                const achievedAll = achievedMap[g.id] ?? {};
                const metrics = getGoalMetrics(g).filter((mt) => canSeeCommission || mt.metric !== "avg_commission");
                const isOperator = g.level === "operator";
                const groupCount = Array.isArray(g.group_members) ? g.group_members.length : 0;
                return (
                  <div key={g.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">{typeLabels[g.type]}</span>
                          <span className="text-[10px] text-muted-foreground">{levelLabels[g.level]}</span>
                        </div>
                        <p className="text-sm font-semibold text-foreground">{g.target_name || "Sem nome"}</p>
                        {isOperator && groupCount > 0 && (
                          <p className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1">
                            <Users className="h-3 w-3" /> Grupo: {groupCount} integrante(s)
                          </p>
                        )}
                      </div>
                      {canManage && (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(g)}><Edit className="h-3.5 w-3.5" /></Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleDelete(g.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      {metrics.map((mt) => {
                        const achieved = achievedAll[mt.metric] ?? 0;
                        const pct = getPct(mt.value, achieved);
                        const ok = pct >= 100;
                        return (
                          <div key={mt.metric} className="border-t border-border/60 pt-2 first:border-0 first:pt-0">
                            <div className="flex items-center justify-between mb-1">
                              <p className="text-xs font-medium text-foreground">{metricLabels[mt.metric]}</p>
                              <div className={`text-sm font-heading font-bold ${ok ? "text-secondary" : pct >= 80 ? "text-chart-3" : "text-foreground"}`}>
                                {pct}%
                              </div>
                            </div>
                            <div className="flex items-end justify-between mb-1.5">
                              <div>
                                <p className="text-[10px] text-muted-foreground">Realizado {measuring && "• calculando..."}</p>
                                <p className="text-sm font-heading font-bold text-foreground">{fmt(mt.metric, achieved)}</p>
                              </div>
                              <div className="text-right">
                                <p className="text-[10px] text-muted-foreground">Meta</p>
                                <p className="text-sm font-heading font-bold text-muted-foreground">{fmt(mt.metric, mt.value)}</p>
                              </div>
                            </div>
                            <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${ok ? "bg-secondary" : pct >= 80 ? "bg-chart-3" : "bg-primary"}`} style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {g.period_start && g.period_end && (
                      <p className="text-[10px] text-muted-foreground mt-3">
                        {new Date(g.period_start + "T00:00:00").toLocaleDateString("pt-BR")} → {new Date(g.period_end + "T00:00:00").toLocaleDateString("pt-BR")}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="producao" className="mt-4">
          <ProducaoTab />
        </TabsContent>
      </Tabs>

      <GoalFormDialog open={open} onOpenChange={setOpen} goal={editing} onSaved={load} />
    </div>
  );
}