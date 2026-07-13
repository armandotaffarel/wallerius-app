import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { TrendingUp, FileText, Calculator, Building2, AlertTriangle, RefreshCw } from "lucide-react";

const monthlyData = [
{ m: "Out", v: 42000 }, { m: "Nov", v: 58000 }, { m: "Dez", v: 47000 },
{ m: "Jan", v: 71000 }, { m: "Fev", v: 65000 }, { m: "Mar", v: 89000 }];

const pieData = [
{ name: "Rural", value: 52, color: "#1B3FA0" },
{ name: "Equipamentos", value: 18, color: "#4DB848" },
{ name: "Patrimonial", value: 12, color: "#F59E0B" },
{ name: "Frota", value: 10, color: "#8B5CF6" },
{ name: "Outros", value: 8, color: "#64748B" }];



function StatCard({ icon: Icon, label, value, sub, color = "primary" }) {
  const colors = { primary: "text-primary bg-primary/10", secondary: "text-secondary bg-secondary/10", chart3: "text-chart-3 bg-chart-3/10" };
  return (
    <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${colors[color]}`}>
        {Icon && <Icon className="h-5 w-5" />}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-heading font-bold text-foreground">{value}</p>
        {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
      </div>
    </div>);

}

export default function MasterDashboard({ data, user }) {
  const totalPremium = data.policies.reduce((s, p) => s + (p.premium || 0), 0);
  const activePolicies = data.policies.filter((p) => p.status === "active").length;
  const thisMonthQuotes = data.quotes.filter((q) => {
    const d = new Date(q.created_date);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }).length;

  const fmt = (v) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Rankings reais, calculados a partir dos dados de apólices — visíveis somente para o Gestor Master
  const resellerRanking = data.resellers.map((r) => {
    const realized = data.policies.filter((p) => p.reseller_id === r.id).reduce((s, p) => s + (p.premium || 0), 0);
    return { name: r.name, city: [r.city, r.state].filter(Boolean).join("/"), target: r.monthly_target || 0, realized };
  }).sort((a, b) => b.realized - a.realized);

  const salespersonTotals = {};
  data.policies.forEach((p) => {
    if (!p.salesperson_email) return;
    salespersonTotals[p.salesperson_email] = (salespersonTotals[p.salesperson_email] || 0) + (p.premium || 0);
  });
  const salespersonRanking = Object.entries(salespersonTotals)
    .map(([email, realized]) => ({ email, realized }))
    .sort((a, b) => b.realized - a.realized)
    .slice(0, 5);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Dashboard Master</h1>
        <p className="text-sm text-muted-foreground mt-1">Visão consolidada — todas as revendas</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Prêmio Total Emitido" value={`R$ ${totalPremium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} sub="no mês atual" color="primary" />
        <StatCard icon={FileText} label="Apólices Ativas" value={activePolicies || data.policies.length} sub="na carteira" color="secondary" />
        <StatCard icon={Calculator} label="Cotações no Mês" value={thisMonthQuotes} sub="novas cotações" color="chart3" />
        <StatCard icon={Building2} label="Revendas Ativas" value={data.resellers.filter((r) => r.status === "active").length || 4} sub="parceiros" color="primary" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Gráfico mensal */}
        <div className="xl:col-span-2 border border-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4"> Evolução de Prêmio Semestre
</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={monthlyData}>
              <XAxis dataKey="m" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `${v / 1000}k`} />
              <Tooltip formatter={(v) => [`R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, "Prêmio"]} contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="v" fill="hsl(225 72% 37%)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Distribuição */}
        <div className="bg-card border border-border rounded-xl p-5">
          <h3 className="text-sm font-semibold text-foreground mb-4">Distribuição por Ramo</h3>
          <ResponsiveContainer width="100%" height={140}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value">
                {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="space-y-1.5 mt-2">
            {pieData.map((d) => <div key={d.name} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full" style={{ background: d.color }} />
                  <span className="text-muted-foreground">{d.name}</span>
                </div>
                <span className="font-medium text-foreground">{d.value}%</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Ranking revendas */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Ranking de Revendas — Meta do Mês</h3>
        {resellerRanking.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">Nenhuma revenda cadastrada</p>
        ) : (
          <div className="space-y-3">
            {resellerRanking.map((r, i) => {
              const pct = r.target > 0 ? Math.min(100, Math.round(r.realized / r.target * 100)) : 0;
              const ok = pct >= 100;
              return (
                <div key={r.name} className="space-y-1">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-bold w-5 ${i === 0 ? "text-chart-3" : "text-muted-foreground"}`}>#{i + 1}</span>
                      <div>
                        <span className="font-medium text-foreground">{r.name}</span>
                        <span className="text-xs text-muted-foreground ml-2">{r.city}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-sm font-bold ${ok ? "text-secondary" : "text-foreground"}`}>{pct}%</span>
                      <span className="text-xs text-muted-foreground ml-1">{fmt(r.realized)}/{fmt(r.target)}</span>
                    </div>
                  </div>
                  <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${ok ? "bg-secondary" : pct >= 80 ? "bg-chart-3" : "bg-primary"}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>);
            })}
          </div>
        )}
      </div>

      {/* Ranking vendedores */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Ranking de Vendedores — Prêmio Emitido</h3>
        {salespersonRanking.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">Nenhuma produção registrada ainda</p>
        ) : (
          <div className="space-y-3">
            {salespersonRanking.map((s, i) => (
              <div key={s.email} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-bold w-5 ${i === 0 ? "text-chart-3" : "text-muted-foreground"}`}>#{i + 1}</span>
                  <span className="font-medium text-foreground">{s.email}</span>
                </div>
                <span className="text-sm font-bold text-foreground">{fmt(s.realized)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Alertas */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="h-4 w-4 text-chart-3" />
          <h3 className="text-sm font-semibold text-foreground">Alertas Automáticos</h3>
        </div>
        <div className="space-y-2">
          {[
          { msg: "IRRIGANORTE está a 37% da meta mensal — intervenção necessária", type: "critical" },
          { msg: "4 apólices rurais vencem nos próximos 30 dias sem renovação iniciada", type: "warning" },
          { msg: "IRRIGAMISSÕES atingiu 78% da meta — no caminho certo", type: "info" }].
          map((a, i) =>
          <div key={i} className={`text-xs px-3 py-2 rounded-lg border ${a.type === "critical" ? "bg-destructive/10 border-destructive/20 text-destructive" : a.type === "warning" ? "bg-chart-3/10 border-chart-3/20 text-chart-3" : "bg-primary/10 border-primary/20 text-primary"}`}>
              {a.msg}
            </div>
          )}
        </div>
      </div>
    </div>);

}