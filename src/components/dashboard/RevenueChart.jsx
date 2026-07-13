import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

const data = [
  { month: "Jan", premium: 420000, commission: 63000 },
  { month: "Fev", premium: 380000, commission: 57000 },
  { month: "Mar", premium: 510000, commission: 76500 },
  { month: "Abr", premium: 470000, commission: 70500 },
  { month: "Mai", premium: 590000, commission: 88500 },
  { month: "Jun", premium: 620000, commission: 93000 },
  { month: "Jul", premium: 680000, commission: 102000 },
  { month: "Ago", premium: 720000, commission: 108000 },
  { month: "Set", premium: 650000, commission: 97500 },
  { month: "Out", premium: 810000, commission: 121500 },
  { month: "Nov", premium: 880000, commission: 132000 },
  { month: "Dez", premium: 950000, commission: 142500 },
];

const formatCurrency = (v) => `R$ ${(v / 1000).toFixed(0)}k`;

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg p-3 shadow-xl">
      <p className="text-xs font-medium text-foreground mb-2">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs text-muted-foreground">
          <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: p.color }} />
          {p.name === "premium" ? "Prêmio" : "Comissão"}: R$ {p.value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </p>
      ))}
    </div>
  );
};

export default function RevenueChart() {
  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-heading font-semibold text-foreground">Evolução Mensal</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Prêmio emitido e comissão</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-[11px] text-muted-foreground">Prêmio</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-secondary" />
            <span className="text-[11px] text-muted-foreground">Comissão</span>
          </div>
        </div>
      </div>
      <div className="h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gradPremium" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(152, 60%, 45%)" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(152, 60%, 45%)" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradCommission" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="hsl(217, 60%, 50%)" stopOpacity={0.3} />
                <stop offset="95%" stopColor="hsl(217, 60%, 50%)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 30%, 14%)" />
            <XAxis dataKey="month" tick={{ fill: "hsl(215, 20%, 55%)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={formatCurrency} tick={{ fill: "hsl(215, 20%, 55%)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="premium" stroke="hsl(152, 60%, 45%)" fill="url(#gradPremium)" strokeWidth={2} />
            <Area type="monotone" dataKey="commission" stroke="hsl(217, 60%, 50%)" fill="url(#gradCommission)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}