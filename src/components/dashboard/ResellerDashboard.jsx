import { useState, useEffect } from "react";
import { TrendingUp, FileText, ClipboardList } from "lucide-react";
import { base44 } from "@/api/base44Client";
import StatCard from "@/components/shared/StatCard";
import ResellerTeamProduction from "./ResellerTeamProduction";
import ResellerPoliciesTable from "./ResellerPoliciesTable";

export default function ResellerDashboard({ data, user }) {
  const [salespeople, setSalespeople] = useState([]);

  useEffect(() => {
    const loadTeam = async () => {
      const team = await base44.entities.User.filter({ reseller_id: user?.reseller_id, role: "vendedor" });
      setSalespeople(team);
    };
    if (user?.reseller_id) loadTeam();
  }, [user?.reseller_id]);

  // data.policies / quotes already come RLS-scoped to this reseller's own records
  const totalPremium = data.policies.reduce((s, p) => s + (p.premium || 0), 0);
  const openQuotes = data.quotes.filter((q) => !["apolice_emitida", "negocio_perdido", "cancelada"].includes(q.status)).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Dashboard da Revenda</h1>
        <p className="text-sm text-muted-foreground mt-1">Produção e apólices dos vendedores da sua revenda</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard icon={TrendingUp} label="Prêmio Total" value={`R$ ${totalPremium.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} sub="carteira da revenda" color="primary" />
        <StatCard icon={FileText} label="Apólices" value={data.policies.length} sub="na carteira" color="secondary" />
        <StatCard icon={ClipboardList} label="Cotações Abertas" value={openQuotes} sub="em andamento" color="primary" />
      </div>

      <ResellerTeamProduction policies={data.policies} salespeople={salespeople} />

      <ResellerPoliciesTable policies={data.policies} />
    </div>
  );
}