import { useState, useEffect } from "react";
import { TrendingUp, FileText, DollarSign, ClipboardList } from "lucide-react";
import { base44 } from "@/api/base44Client";
import ResellerTeamProduction from "./ResellerTeamProduction";
import ResellerPoliciesTable from "./ResellerPoliciesTable";
import ResellerCommissionsTable from "./ResellerCommissionsTable";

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
  const [salespeople, setSalespeople] = useState([]);

  useEffect(() => {
    const loadTeam = async () => {
      const team = await base44.entities.User.filter({ reseller_id: user?.reseller_id, role: "vendedor" });
      setSalespeople(team);
    };
    if (user?.reseller_id) loadTeam();
  }, [user?.reseller_id]);

  // data.policies / quotes / commissions already come RLS-scoped to this reseller's own records
  const totalPremium = data.policies.reduce((s, p) => s + (p.premium || 0), 0);
  const totalCommission = data.commissions.reduce((s, c) => s + (c.commission_value || 0), 0);
  const openQuotes = data.quotes.filter((q) => !["apolice_emitida", "negocio_perdido", "cancelada"].includes(q.status)).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Dashboard da Revenda</h1>
        <p className="text-sm text-muted-foreground mt-1">Produção, comissões e apólices dos vendedores da sua revenda</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Prêmio Total" value={`R$ ${totalPremium.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} sub="carteira da revenda" color="primary" />
        <StatCard icon={FileText} label="Apólices" value={data.policies.length} sub="na carteira" color="secondary" />
        <StatCard icon={DollarSign} label="Comissão Total" value={`R$ ${totalCommission.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} sub="acumulada" color="chart3" />
        <StatCard icon={ClipboardList} label="Cotações Abertas" value={openQuotes} sub="em andamento" color="primary" />
      </div>

      <ResellerTeamProduction policies={data.policies} commissions={data.commissions} salespeople={salespeople} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ResellerPoliciesTable policies={data.policies} />
        <ResellerCommissionsTable commissions={data.commissions} />
      </div>
    </div>
  );
}