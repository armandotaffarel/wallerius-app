import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { TrendingUp, FileText, DollarSign, Target, Users } from "lucide-react";

const monthlyData = [
  { m: "Out", v: 18000 }, { m: "Nov", v: 24000 }, { m: "Dez", v: 19000 },
  { m: "Jan", v: 31000 }, { m: "Fev", v: 28000 }, { m: "Mar", v: 35000 },
];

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
    </div>
  );
}

export default function ResellerDashboard({ data, user }) {
  const myPolicies = data.policies.filter(p => p.salesperson_email === user?.email || true);
  const totalPremium = myPolicies.reduce((s, p) => s + (p.premium || 0), 0);
  const meta = 80000;
  const pct = Math.min(100, Math.round((totalPremium / meta) * 100)) || 44;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Dashboard da Revenda</h1>
        <p className="text-sm text-muted-foreground mt-1">Acompanhe a performance da sua equipe</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Prêmio no Mês" value="R$ 35k" sub="realizado" color="primary" />
        <StatCard icon={FileText} label="Apólices Ativas" value={myPolicies.length || 12} sub="na carteira" color="secondary" />
        <StatCard icon={DollarSign} label="Comissão Prevista" value="R$ 4.2k" sub="este mês" color="chart3" />
        <StatCard icon={Users} label="Cotações Abertas" value={data.quotes.length || 5} sub="em andamento" color="primary" />
      </div>

      {/* Meta mensal */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-secondary" />
            <h3 className="text-sm font-semibold text-foreground">Meta do Mês</h3>
          </div>
          <span className={`text-lg font-heading font-bold ${pct >= 100 ? "text-secondary" : "text-foreground"}`}>{pct}%</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden mb-2">
          <div className={`h-full rounded-full transition-all ${pct >= 100 ? "bg-secondary" : pct >= 80 ? "bg-chart-3" : "bg-primary"}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>R$ {(meta * pct / 100 / 1000).toFixed(0)}k realizado</span>
          <span>Meta: R$ {(meta / 1000).toFixed(0)}k</span>
        </div>
      </div>

      {/* Gráfico */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4">Evolução Mensal de Prêmio</h3>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={monthlyData}>
            <XAxis dataKey="m" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={v => `${v/1000}k`} />
            <Tooltip formatter={v => [`R$ ${v.toLocaleString("pt-BR")}`, "Prêmio"]} contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }} />
            <Bar dataKey="v" fill="hsl(225 72% 37%)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}