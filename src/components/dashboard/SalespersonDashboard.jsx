import { Target, Calculator, RefreshCw, Star, TrendingUp } from "lucide-react";

function StatCard({ icon: Icon, label, value, color = "primary" }) {
  const colors = { primary: "text-primary bg-primary/10", secondary: "text-secondary bg-secondary/10", chart3: "text-chart-3 bg-chart-3/10" };
  return (
    <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${colors[color]}`}>
        {Icon && <Icon className="h-5 w-5" />}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-heading font-bold text-foreground">{value}</p>
      </div>
    </div>
  );
}

export default function SalespersonDashboard({ data, user }) {
  const myQuotes = data.quotes.filter(q => q.salesperson_email === user?.email || q.preposto_email === user?.email);
  const myPolicies = (data.policies || []).filter(p => p.salesperson_email === user?.email);
  const realized = myPolicies.reduce((s, p) => s + (p.premium || 0), 0);
  const myGoal = (data.goals || []).find(g => g.level === "salesperson" && g.target_id === user?.email);
  const meta = myGoal?.value || 0;
  const pct = meta > 0 ? Math.round((realized / meta) * 100) : 0;

  const trailProgress = [
    { name: "Onboarding do Vendedor", done: 4, total: 5, points: 40 },
    { name: "Fundamentos do Seguro Rural", done: 2, total: 6, points: 20 },
    { name: "Técnicas de Venda", done: 0, total: 5, points: 0 },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">
          Olá, {user?.full_name?.split(" ")[0] || "Vendedor"}! 👋
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Veja seu desempenho de hoje</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Prêmio Emitido" value={`R$ ${realized.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="primary" />
        <StatCard icon={Calculator} label="Minhas Cotações" value={myQuotes.length} color="secondary" />
        <StatCard icon={RefreshCw} label="Renovações" value="2 urgentes" color="chart3" />
        <StatCard icon={Star} label="Pontuação" value="60 pts" color="secondary" />
      </div>

      {/* Meta pessoal */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-secondary" />
            <h3 className="text-sm font-semibold">Minha Meta do Mês</h3>
          </div>
          <span className="text-lg font-heading font-bold text-foreground">{pct}%</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden mb-2">
          <div className={`h-full rounded-full transition-all ${pct >= 100 ? "bg-secondary" : "bg-primary"}`} style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>R$ {realized.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} realizado</span>
          <span>Meta: R$ {meta.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
      </div>

      {/* Trilhas de treinamento */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
          <Star className="h-4 w-4 text-chart-3" /> Minha Trilha de Treinamentos
        </h3>
        <div className="space-y-3">
          {trailProgress.map(t => {
            const p = Math.round((t.done / t.total) * 100);
            return (
              <div key={t.name}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-foreground">{t.name}</span>
                  <span className="text-muted-foreground">{t.done}/{t.total} módulos • {t.points} pts</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-secondary rounded-full" style={{ width: `${p}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}