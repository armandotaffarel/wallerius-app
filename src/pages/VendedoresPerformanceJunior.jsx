import { useState, useEffect, useMemo } from "react";
import { Target, TrendingUp, Award, AlertTriangle, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useOutletContext } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";
import PageHeader from "@/components/shared/PageHeader";
import StatCard from "@/components/shared/StatCard";
import PeriodFilter from "@/components/shared/PeriodFilter";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";

const fmtBRL = (n) =>
  `R$ ${(Number(n) || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;

const STATUS_META = {
  atingido: { label: "Atingiu", cls: "bg-secondary/10 text-secondary border-secondary/20" },
  risco: { label: "Em risco", cls: "bg-chart-3/10 text-chart-3 border-chart-3/20" },
  abaixo: { label: "Abaixo", cls: "bg-destructive/10 text-destructive border-destructive/20" },
  sem_meta: { label: "Sem meta", cls: "bg-muted text-muted-foreground border-border" }
};

// Painel de performance dos vendedores júnior: metas (Goal.value) × prêmios
// emitidos (Policy.premium). Escopo automático por perfil:
//   master/admin/backoffice → todos os vendedores e metas
//   admin_revenda           → vendedores vinculados à própria revenda (RLS)
//   gestor_grupo            → vendedores com produção no próprio grupo (RLS Policy)
export default function VendedoresPerformanceJunior() {
  const { user } = useOutletContext() || {};
  const role = user?.role;
  const [loading, setLoading] = useState(true);
  const [policies, setPolicies] = useState([]);
  const [goals, setGoals] = useState([]);
  const [users, setUsers] = useState([]);
  const [resellers, setResellers] = useState([]);
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [polData, goalData, resData] = await Promise.all([
          base44.entities.Policy.list("-created_date", 2000),
          base44.entities.Goal.list("-created_date", 1000),
          base44.entities.Reseller.list("-created_date", 500)
        ]);
        setPolicies(polData || []);
        setGoals(goalData || []);
        setResellers(resData || []);

        let uData = [];
        try {
          if (role === "admin_revenda" && user?.reseller_id) {
            uData = await base44.entities.User.filter({
              reseller_id: user.reseller_id,
              role: "vendedor"
            });
          } else if (["master", "admin", "backoffice"].includes(role)) {
            uData = await base44.entities.User.list("-created_date", 1000);
          }
        } catch (e) {
          uData = [];
        }
        setUsers(uData || []);
      } catch (e) {
        console.error("erro performance vendedores:", e);
      } finally {
        setLoading(false);
      }
    };
    if (user) load();
  }, [user, role]);

  const vendedores = useMemo(() => {
    const periodRange = getPeriodRange(periodKey, customRange);

    // Mapa de vendedores em escopo
    const vendedorMap = new Map();

    (users || []).forEach((u) => {
      if (u.role === "vendedor" && u.email) {
        vendedorMap.set(u.email, {
          email: u.email,
          name: u.nickname || u.display_name || u.full_name || u.email,
          reseller_id: u.reseller_id
        });
      }
    });

    // Complementa nome/revenda a partir das policies (RLS já filtra escopo)
    policies.forEach((p) => {
      if (!p.salesperson_email) return;
      if (!vendedorMap.has(p.salesperson_email)) {
        vendedorMap.set(p.salesperson_email, {
          email: p.salesperson_email,
          name: p.salesperson_name || p.salesperson_email,
          reseller_id: p.reseller_id
        });
      } else {
        const v = vendedorMap.get(p.salesperson_email);
        if (!v.reseller_id && p.reseller_id) v.reseller_id = p.reseller_id;
        if (v.name === v.email && p.salesperson_name) v.name = p.salesperson_name;
      }
    });

    // Filtra metas relevantes (escopo automático: só as dos vendedores visíveis)
    const mySellerEmails = new Set(vendedorMap.keys());
    const relevantGoals = goals.filter(
      (g) =>
        g.level === "salesperson" &&
        g.metric === "premium" &&
        mySellerEmails.has(g.target_id)
    );
    const metaByEmail = {};
    relevantGoals.forEach((g) => {
      metaByEmail[g.target_id] = (metaByEmail[g.target_id] || 0) + (g.value || 0);
    });

    const resellerNameById = {};
    resellers.forEach((r) => { resellerNameById[r.id] = r.name; });

    const lista = Array.from(vendedorMap.values()).map((v) => {
      const meta = metaByEmail[v.email] || 0;
      const premio = policies
        .filter(
          (p) =>
            p.salesperson_email === v.email &&
            p.premium > 0 &&
            isDateInRange(
              p.effectuated_at || p.start_date || p.created_date,
              periodRange
            )
        )
        .reduce((s, p) => s + (p.premium || 0), 0);
      const atingido = meta > 0 ? (premio / meta) * 100 : premio > 0 ? 100 : 0;
      const status =
        meta === 0
          ? "sem_meta"
          : atingido >= 100
          ? "atingido"
          : atingido >= 70
          ? "risco"
          : "abaixo";
      return {
        email: v.email,
        name: v.name,
        reseller: resellerNameById[v.reseller_id] || "—",
        meta,
        premio,
        atingido,
        status
      };
    });

    return lista
      .filter((v) => v.meta > 0 || v.premio > 0)
      .sort((a, b) => b.atingido - a.atingido);
  }, [users, policies, goals, resellers, periodKey, customRange]);

  const totais = useMemo(() => {
    const totalMeta = vendedores.reduce((s, v) => s + v.meta, 0);
    const totalPremio = vendedores.reduce((s, v) => s + v.premio, 0);
    const atingGeral = totalMeta > 0 ? (totalPremio / totalMeta) * 100 : 0;
    const atingidos = vendedores.filter((v) => v.status === "atingido").length;
    const abaixo = vendedores.filter((v) => v.status === "abaixo").length;
    return { totalMeta, totalPremio, atingGeral, atingidos, abaixo, total: vendedores.length };
  }, [vendedores]);

  const chartData = useMemo(() => {
    return vendedores
      .slice()
      .sort((a, b) => b.meta + b.premio - (a.meta + a.premio))
      .slice(0, 15)
      .map((v) => ({
        name: (v.name.split(" ")[0] || v.email).slice(0, 14),
        meta: Math.round(v.meta),
        premio: Math.round(v.premio)
      }));
  }, [vendedores]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance dos Vendedores"
        subtitle="Comparativo de metas × prêmios emitidos, com escopo automático por perfil"
      />

      <PeriodFilter
        value={periodKey}
        onChange={setPeriodKey}
        customRange={customRange}
        onCustomRangeChange={setCustomRange}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          icon={Target}
          label="Meta Total"
          value={fmtBRL(totais.totalMeta)}
          sub={`contra ${totais.total} vendedores`}
          color="primary"
        />
        <StatCard
          icon={TrendingUp}
          label="Prêmio Emitido"
          value={fmtBRL(totais.totalPremio)}
          sub="no período"
          color="secondary"
        />
        <StatCard
          icon={Award}
          label="Atingimento Geral"
          value={`${totais.atingGeral.toFixed(1)}%`}
          sub={totais.atingGeral >= 100 ? "meta batida" : totais.atingGeral >= 70 ? "em risco" : "abaixo"}
          color="chart3"
        />
        <StatCard
          icon={AlertTriangle}
          label="Vendedores Abaixo"
          value={totais.abaixo}
          sub={`${totais.atingidos} acima da meta`}
          color="destructive"
        />
      </div>

      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-primary" /> Meta × Prêmio Emitido (Top 15)
        </h3>
        {chartData.length === 0 ? (
          <p className="text-xs text-muted-foreground py-8 text-center">
            Sem dados de metas e prêmios no período selecionado.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="hsl(var(--muted-foreground))" />
              <YAxis
                tickFormatter={(v) =>
                  `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })}k`
                }
                tick={{ fontSize: 11 }}
                stroke="hsl(var(--muted-foreground))"
              />
              <Tooltip
                formatter={(v) => fmtBRL(v)}
                contentStyle={{
                  background: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: 8,
                  fontSize: 12
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="meta" name="Meta" fill="hsl(var(--chart-3))" radius={[6, 6, 0, 0]} />
              <Bar dataKey="premio" name="Prêmio Emitido" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" /> Detalhe por Vendedor
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="pb-2 font-medium">Vendedor</th>
                <th className="pb-2 font-medium">Revenda</th>
                <th className="pb-2 font-medium text-right">Meta</th>
                <th className="pb-2 font-medium text-right">Prêmio Emitido</th>
                <th className="pb-2 font-medium text-right">Atingimento</th>
                <th className="pb-2 font-medium text-center">Status</th>
              </tr>
            </thead>
            <tbody>
              {vendedores.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-muted-foreground text-xs">
                    Nenhum vendedor com meta ou prêmio no período selecionado.
                  </td>
                </tr>
              ) : (
                vendedores.map((v) => {
                  const sm = STATUS_META[v.status];
                  return (
                    <tr key={v.email} className="border-b border-border/50 last:border-0">
                      <td className="py-2.5 font-medium">{v.name}</td>
                      <td className="py-2.5 text-muted-foreground">{v.reseller}</td>
                      <td className="py-2.5 text-right">{fmtBRL(v.meta)}</td>
                      <td className="py-2.5 text-right font-medium">{fmtBRL(v.premio)}</td>
                      <td className="py-2.5 text-right text-muted-foreground">{v.atingido.toFixed(1)}%</td>
                      <td className="py-2.5 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${sm.cls}`}
                        >
                          {sm.label}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="text-xs font-semibold border-t-2 border-border">
                <td className="pt-2.5" colSpan={2}>Totais</td>
                <td className="pt-2.5 text-right">{fmtBRL(totais.totalMeta)}</td>
                <td className="pt-2.5 text-right">{fmtBRL(totais.totalPremio)}</td>
                <td className="pt-2.5 text-right">{totais.atingGeral.toFixed(1)}%</td>
                <td className="pt-2.5" />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}