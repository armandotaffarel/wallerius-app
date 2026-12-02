import { useState, useMemo, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Pencil, Plus, Users, Gauge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Avatar from "@/components/central/Avatar";
import {
  fmtBRL,
  fetchVendedores,
  loadSalesCentralBase,
  computeVendedorMetrics,
  MONTH_KEY,
  sellerMatchesPolicy,
} from "@/lib/salesCentralData";
import FechamentosLista from "@/components/central/FechamentosLista";
import {
  fetchOperators,
  computeOperatorGroupProduction,
  monthsBetween,
  findOperatorGoal,
  formatAchieved,
  formatGoalValue,
} from "@/lib/operatorMetrics";
import MetaProducaoDialog from "@/components/metas/MetaProducaoDialog";
import OperatorGroupDialog from "@/components/goals/OperatorGroupDialog";
import { canUser } from "@/lib/permissions";
import { vendedorFechamentos } from "@/lib/goalMetrics";
import { base44 } from "@/api/base44Client";

const fmtDate = (d) => (d ? new Date(String(d).slice(0, 10) + "T00:00:00").toLocaleDateString("pt-BR") : "");

const metricLabels = {
  premium: "Prêmio (R$)",
  policies: "Nº Apólices",
  quotes: "Nº Cotações",
  conversion: "Conversão (%)",
};

const currentMonth = () => new Date().toISOString().slice(0, 7);
const vendedorDisplay = (v) => v.nickname || v.display_name || v.full_name || v.email;

export default function ProducaoTab() {
  const { user } = useOutletContext();
  const [loading, setLoading] = useState(true);
  const [vendedores, setVendedores] = useState([]);
  const [base, setBase] = useState(null);
  const [operators, setOperators] = useState([]);
  const [groups, setGroups] = useState({});
  const [selected, setSelected] = useState("__all__");
  const [dialog, setDialog] = useState(null);
  const [groupDialog, setGroupDialog] = useState(null);

  const canManage = canUser(user, "goals", "create");

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    const [vends, b, ops, grpRes] = await Promise.all([
      fetchVendedores(),
      loadSalesCentralBase(),
      fetchOperators(),
      base44.entities.OperatorGroup.filter({}, { limit: 200 }),
    ]);
    const grpList = Array.isArray(grpRes) ? grpRes : grpRes?.items || [];
    const grpMap = {};
    for (const g of grpList) grpMap[g.operator_email] = g;
    setVendedores(vends);
    setBase(b);
    setOperators(ops);
    setGroups(grpMap);
    setLoading(false);
  };

  const claimedPrepostoIds = useMemo(() => {
    const s = new Set();
    for (const v of vendedores) if (v.is_preposto && v.preposto_id) s.add(v.preposto_id);
    return s;
  }, [vendedores]);

  const selectedVendedor = useMemo(
    () => vendedores.find((v) => v.email === selected) || null,
    [vendedores, selected]
  );

  const vendedorGoal = useMemo(() => {
    if (!base || !selectedVendedor) return null;
    const email = selectedVendedor.email;
    return (
      base.goals.find(
        (g) =>
          g.level === "salesperson" &&
          g.target_id === email &&
          g.status === "active" &&
          g.metric === "premium"
      ) ||
      base.goals.find(
        (g) => g.level === "salesperson" && g.target_id === email && g.status === "active"
      ) ||
      null
    );
  }, [base, selectedVendedor]);

  const periodMonths = useMemo(() => {
    if (vendedorGoal && vendedorGoal.period_start && vendedorGoal.period_end) {
      return monthsBetween(vendedorGoal.period_start, vendedorGoal.period_end);
    }
    return [currentMonth()];
  }, [vendedorGoal]);

  const vendedorMetrics = useMemo(() => {
    if (!base || !selectedVendedor) return null;
    return computeVendedorMetrics(base, selectedVendedor, periodMonths, claimedPrepostoIds);
  }, [base, selectedVendedor, periodMonths, claimedPrepostoIds]);

  const vendedorVals = useMemo(() => {
    if (!base || !selectedVendedor || !vendedorMetrics)
      return { premium: 0, producedDeals: 0, quoted: 0, conversion: 0 };
    const email = selectedVendedor.email;
    const qs = base.quotes.filter(
      (q) => q.salesperson_email === email && periodMonths.includes(MONTH_KEY(q))
    );
    const quoted = qs.filter((q) => q.status !== "cancelada").length;
    const producedDeals = vendedorMetrics.closedDeals;
    const premium = vendedorMetrics.premium;
    const conversion = quoted > 0 ? Math.round((producedDeals / quoted) * 100) : 0;
    const fech = vendedorFechamentos(base, selectedVendedor, periodMonths, claimedPrepostoIds);
    const goalVals = { premium: fech.premium, producedDeals: fech.policies, quoted, conversion };
    return { premium, producedDeals, quoted, conversion, goalVals };
  }, [base, selectedVendedor, vendedorMetrics, periodMonths, claimedPrepostoIds]);

  const vendedorAchievement = useMemo(() => {
    if (!vendedorGoal) return { ach: null, pct: 0 };
    const ach = formatAchieved(vendedorGoal.metric, vendedorVals.goalVals || vendedorVals);
    const pct = vendedorGoal.value > 0 ? Math.round((ach.value / vendedorGoal.value) * 100) : 0;
    return { ach, pct };
  }, [vendedorGoal, vendedorVals]);

  // Negócios efetivamente fechados pelo vendedor selecionado, dentro do período da meta.
  const vendedorFechados = useMemo(() => {
    if (!base || !selectedVendedor) return [];
    return base.policies.filter(
      (p) => periodMonths.includes(MONTH_KEY(p)) && sellerMatchesPolicy(p, selectedVendedor)
    );
  }, [base, selectedVendedor, periodMonths]);

  const operatorRows = useMemo(() => {
    if (!base) return [];
    const vEmail = selectedVendedor ? selectedVendedor.email : null;
    const rows = operators.map((op) => {
      const grp = groups[op.email];
      const memberEmails = (grp?.members || []).map((m) => m.email);
      // Quando um vendedor está selecionado, só mostra operadores cujo grupo
      // o inclui (ou todos, se nenhum vendedor selecionado).
      if (vEmail && !memberEmails.includes(vEmail)) return null;
      const vals = computeOperatorGroupProduction(base, memberEmails, periodMonths);
      const metric = vendedorGoal?.metric || "premium";
      const goal = findOperatorGoal(base.goals, op.email, metric);
      const ach = formatAchieved(metric, vals);
      const pct = goal && goal.value > 0 ? Math.round((ach.value / goal.value) * 100) : 0;
      return {
        ...op,
        ...vals,
        producedPremium: vals.producedPremium,
        memberCount: memberEmails.length,
        goal,
        metric,
        ach,
        pct,
      };
    }).filter(Boolean);
    return rows.sort((a, b) => b.producedPremium - a.producedPremium);
  }, [base, operators, groups, selectedVendedor, periodMonths, vendedorGoal]);

  const vendedoresResumo = useMemo(() => {
    if (!base || selectedVendedor) return [];
    const months = [currentMonth()];
    return vendedores
      .map((v) => {
        const m = computeVendedorMetrics(base, v, months, claimedPrepostoIds);
        const f = vendedorFechamentos(base, v, months, claimedPrepostoIds);
        const goal =
          base.goals.find(
            (g) =>
              g.level === "salesperson" &&
              g.target_id === v.email &&
              g.status === "active" &&
              g.metric === "premium"
          ) || null;
        const pct = goal && goal.value > 0 ? Math.round((f.premium / goal.value) * 100) : 0;
        return { vendedor: v, metrics: m, goal, pct };
      })
      .sort((a, b) => b.metrics.premium - a.metrics.premium);
  }, [base, vendedores, selectedVendedor, claimedPrepostoIds]);

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-3">
        <div className="w-full sm:w-72">
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todos os vendedores</SelectItem>
              {vendedores.map((v) => (
                <SelectItem key={v.email} value={v.email}>{vendedorDisplay(v)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {selectedVendedor ? (
        <VendedorProducaoCard
          vendedor={selectedVendedor}
          goal={vendedorGoal}
          vals={vendedorVals}
          achievement={vendedorAchievement}
          canManage={canManage}
          onEditGoal={() =>
            setDialog({
              level: "salesperson",
              target: { id: selectedVendedor.email, name: vendedorDisplay(selectedVendedor) },
              goal: vendedorGoal,
            })
          }
        />
      ) : (
        <VendedoresResumoTable resumo={vendedoresResumo} canManage={canManage} onEditGoal={(v, goal) =>
          setDialog({ level: "salesperson", target: { id: v.email, name: vendedorDisplay(v) }, goal })
        } />
      )}

      {selectedVendedor && (
        <FechamentosLista
          policies={vendedorFechados}
          vendedores={vendedores}
          title={`Fechamentos de ${vendedorDisplay(selectedVendedor)} no período da meta`}
          emptyText="Nenhum negócio fechado por este vendedor no período da meta."
        />
      )}

      <OperatorsTable
        rows={operatorRows}
        scoped={!!selectedVendedor}
        canManage={canManage}
        onEditGoal={(op) =>
          setDialog({
            level: "operator",
            target: { id: op.email, name: op.name },
            goal: op.goal,
          })
        }
        onEditGroup={(op) => setGroupDialog(op)}
      />

      {groupDialog && (
        <OperatorGroupDialog
          open={!!groupDialog}
          onOpenChange={(o) => !o && setGroupDialog(null)}
          operator={groupDialog}
          vendedores={vendedores}
          onSaved={load}
        />
      )}

      {dialog && (
        <MetaProducaoDialog
          open={!!dialog}
          onOpenChange={(o) => !o && setDialog(null)}
          level={dialog.level}
          target={dialog.target}
          goal={dialog.goal}
          onSaved={load}
        />
      )}
    </div>
  );
}

function VendedorProducaoCard({ vendedor, goal, vals, achievement, canManage, onEditGoal }) {
  const pct = achievement.pct;
  const ok = pct >= 100;
  const metric = goal?.metric || "premium";
  return (
    <div className="bg-card border border-border rounded-xl shadow-soft p-5">
      <div className="flex items-center gap-3 mb-4">
        <Avatar name={vendedorDisplay(vendedor)} email={vendedor.email} size={48} />
        <div className="flex-1">
          <p className="text-sm font-heading font-semibold">{vendedorDisplay(vendedor)}</p>
          <p className="text-xs text-muted-foreground">{vendedor.email}</p>
        </div>
        {canManage && (
          <Button variant="outline" size="sm" onClick={onEditGoal}>
            {goal ? <><Pencil className="h-3.5 w-3.5 mr-1.5" /> Editar meta</> : <><Plus className="h-3.5 w-3.5 mr-1.5" /> Definir meta</>}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <MiniStat label="Prêmio Produzido" value={fmtBRL(vals.premium)} tone="blue" />
        <MiniStat label="Negócios Fechados" value={String(vals.producedDeals)} tone="green" />
        <MiniStat label="Cotações" value={String(vals.quoted)} tone="orange" />
        <MiniStat label="Conversão" value={`${vals.conversion}%`} tone="default" />
      </div>

      <div className="mt-4 p-3 bg-muted/30 rounded-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-muted-foreground">
            Meta {metricLabels[metric] || ""} {goal ? `· ${fmtDate(goal.period_start)} → ${fmtDate(goal.period_end)}` : "não definida"}
          </span>
          <span className="text-xs font-medium text-muted-foreground">
            {goal ? `${achievement.ach?.display || "—"} / ${formatGoalValue(metric, goal.value)}` : "—"}
          </span>
        </div>
        <div className="h-2.5 bg-muted rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${ok ? "bg-secondary" : pct >= 70 ? "bg-chart-3" : "bg-destructive"}`}
            style={{ width: `${Math.min(pct, 100)}%` }}
          />
        </div>
        <div className="flex items-center justify-between mt-2">
          <span className={`text-sm font-semibold ${ok ? "text-secondary" : pct >= 70 ? "text-chart-3" : "text-destructive"}`}>
            {pct}% atingido
          </span>
          {ok ? (
            <span className="text-xs font-medium text-secondary">🎉 Meta atingida</span>
          ) : pct >= 70 ? (
            <span className="text-xs text-chart-3">⚠️ Faltam {100 - pct}%</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function MiniStat({ label, value, tone }) {
  const cls = {
    blue: "text-primary",
    green: "text-secondary",
    orange: "text-chart-3",
    default: "text-foreground",
  };
  return (
    <div className="bg-muted/30 rounded-lg p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`text-lg font-heading font-semibold ${cls[tone] || ""}`}>{value}</p>
    </div>
  );
}

function VendedoresResumoTable({ resumo, canManage, onEditGoal }) {
  return (
    <div className="bg-card border border-border rounded-xl shadow-soft overflow-hidden">
      <div className="px-4 py-3 border-b border-border">
        <h3 className="text-sm font-heading font-semibold flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" /> Vendedores — meta x produzido (mês corrente)
        </h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <th className="text-left font-medium px-4 py-2">Vendedor</th>
              <th className="text-right font-medium px-3 py-2">Prêmio</th>
              <th className="text-right font-medium px-3 py-2 hidden md:table-cell">Negócios</th>
              <th className="text-center font-medium px-3 py-2">Meta</th>
              <th className="text-center font-medium px-3 py-2">%</th>
              <th className="text-right font-medium px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {resumo.map((r) => (
              <tr key={r.vendedor.email} className="border-t border-border/60 hover:bg-muted/30">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={vendedorDisplay(r.vendedor)} email={r.vendedor.email} size={30} />
                    <span className="font-medium truncate">{vendedorDisplay(r.vendedor)}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-right font-medium">{fmtBRL(r.metrics.premium)}</td>
                <td className="px-3 py-2.5 text-right hidden md:table-cell text-muted-foreground">{r.metrics.closedDeals}</td>
                <td className="px-3 py-2.5 text-center">
                  {r.goal ? formatGoalValue(r.goal.metric, r.goal.value) : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-3 py-2.5 text-center">
                  <span className={r.pct >= 100 ? "text-secondary font-medium" : r.pct >= 70 ? "text-chart-3" : "text-destructive"}>
                    {r.goal ? `${r.pct}%` : "—"}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  {canManage && (
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEditGoal(r.vendedor, r.goal)}>
                      {r.goal ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {resumo.length === 0 && (
              <tr><td colSpan={6} className="text-center text-muted-foreground py-8">Nenhum vendedor ativo.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OperatorsTable({ rows, scoped, canManage, onEditGoal, onEditGroup }) {
  return (
    <div className="bg-card border border-border rounded-xl shadow-soft overflow-hidden">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-heading font-semibold flex items-center gap-2">
          <Gauge className="h-4 w-4 text-primary" />
          {scoped ? "Operadores vinculados a este vendedor" : "Operadores — produção do grupo de vendedores"}
        </h3>
        <span className="text-xs text-muted-foreground">{rows.length} operadores</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
              <th className="text-left font-medium px-4 py-2">Operador</th>
              <th className="text-center font-medium px-3 py-2">Grupo</th>
              <th className="text-right font-medium px-3 py-2">Cotações</th>
              <th className="text-right font-medium px-3 py-2 hidden md:table-cell">Negócios</th>
              <th className="text-right font-medium px-3 py-2">Prêmio Produzido</th>
              <th className="text-center font-medium px-3 py-2">Meta</th>
              <th className="text-center font-medium px-3 py-2">Atingido</th>
              <th className="text-center font-medium px-3 py-2">%</th>
              <th className="text-right font-medium px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((op) => (
              <tr key={op.email} className="border-t border-border/60 hover:bg-muted/30">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={op.name} email={op.email} size={30} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{op.name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{op.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-center">
                  {op.memberCount > 0 ? (
                    <span className="text-xs font-medium text-primary">{op.memberCount} vendedor{op.memberCount === 1 ? "" : "es"}</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right text-muted-foreground">{op.quoted}</td>
                <td className="px-3 py-2.5 text-right hidden md:table-cell text-muted-foreground">{op.producedDeals}</td>
                <td className="px-3 py-2.5 text-right font-medium">{fmtBRL(op.producedPremium)}</td>
                <td className="px-3 py-2.5 text-center">
                  {op.goal ? formatGoalValue(op.metric, op.goal.value) : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="px-3 py-2.5 text-center text-muted-foreground">{op.ach?.display || "—"}</td>
                <td className="px-3 py-2.5 text-center">
                  <span className={op.pct >= 100 ? "text-secondary font-medium" : op.pct >= 70 ? "text-chart-3" : op.goal ? "text-destructive" : "text-muted-foreground"}>
                    {op.goal ? `${op.pct}%` : "—"}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="flex items-center justify-end gap-1">
                    {canManage && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          onClick={() => onEditGroup(op)}
                          title="Selecionar vendedores do grupo"
                        >
                          <Users className="h-3.5 w-3.5 mr-1" />
                          {op.memberCount > 0 ? "Grupo" : "Selecionar"}
                        </Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEditGoal(op)} title="Editar meta do operador">
                          {op.goal ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                        </Button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={9} className="text-center text-muted-foreground py-8">
                  {scoped ? "Nenhum operador com este vendedor no grupo." : "Nenhum operador cadastrado."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}