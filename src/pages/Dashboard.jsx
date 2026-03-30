import { useOutletContext } from "react-router-dom";
import {
  DollarSign, FileText, Building2, Users,
  Calculator, TrendingUp, ShieldCheck, RefreshCw
} from "lucide-react";
import StatCard from "../components/shared/StatCard";
import RevenueChart from "../components/dashboard/RevenueChart";
import ResellerRanking from "../components/dashboard/ResellerRanking";
import InsuranceDistribution from "../components/dashboard/InsuranceDistribution";
import AlertsPanel from "../components/dashboard/AlertsPanel";

export default function Dashboard() {
  const { userRole } = useOutletContext();

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">
          {userRole === "master" ? "Painel Nacional" : userRole === "reseller" ? "Minha Revenda" : "Minha Carteira"}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Visão geral de desempenho — {new Date().toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Prêmio Emitido"
          value="R$ 950.480"
          subtitle="Mês atual"
          icon={DollarSign}
          trend="12.5%"
          trendUp
        />
        <StatCard
          title="Comissão Total"
          value="R$ 142.572"
          subtitle="15% média"
          icon={TrendingUp}
          trend="8.3%"
          trendUp
        />
        <StatCard
          title="Apólices Ativas"
          value="1.847"
          subtitle="+23 este mês"
          icon={FileText}
          trend="3.2%"
          trendUp
        />
        <StatCard
          title={userRole === "master" ? "Revendas Ativas" : "Cotações Abertas"}
          value={userRole === "master" ? "32" : "18"}
          subtitle={userRole === "master" ? "Em todo o Brasil" : "Aguardando retorno"}
          icon={userRole === "master" ? Building2 : Calculator}
        />
      </div>

      {/* Second row stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Renovações Pendentes"
          value="47"
          subtitle="12 críticas"
          icon={RefreshCw}
          trend="5 novas"
          trendUp={false}
        />
        <StatCard
          title="Cotações do Mês"
          value="68"
          subtitle="Taxa conv. 42%"
          icon={Calculator}
          trend="15.1%"
          trendUp
        />
        <StatCard
          title="Clientes Ativos"
          value="892"
          subtitle="+15 novos"
          icon={Users}
          trend="5.4%"
          trendUp
        />
        <StatCard
          title="Seguro Rural"
          value="R$ 361.182"
          subtitle="38% do total"
          icon={ShieldCheck}
          trend="22.1%"
          trendUp
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <RevenueChart />
        </div>
        <InsuranceDistribution />
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {userRole === "master" && <ResellerRanking />}
        <AlertsPanel />
      </div>
    </div>
  );
}