import { DollarSign, Wallet, Percent } from "lucide-react";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function ClosingsSummaryCards({ quotes, showCommission }) {
  const totalNet = quotes.reduce((s, q) => s + (q.net_premium || 0), 0);
  const totalGross = quotes.reduce((s, q) => s + (q.total_premium || q.net_premium || 0), 0);
  const totalCommission = quotes.reduce((s, q) => s + (q.worked_commission || 0), 0);

  const cards = [
    { icon: Wallet, label: "Prêmio Líquido", value: fmt(totalNet), color: "text-primary bg-primary/10" },
    { icon: DollarSign, label: "Prêmio Total", value: fmt(totalGross), color: "text-chart-3 bg-chart-3/10" },
  ];
  if (showCommission) {
    cards.push({ icon: Percent, label: "Comissão", value: fmt(totalCommission), color: "text-secondary bg-secondary/10" });
  }

  return (
    <div className={`grid grid-cols-1 gap-4 ${cards.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {cards.map((c) => (
        <div key={c.label} className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
          <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${c.color}`}>
            <c.icon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{c.label}</p>
            <p className="text-lg font-heading font-bold text-foreground">{c.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}