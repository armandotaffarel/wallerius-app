import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import MasterDashboard from "../components/dashboard/MasterDashboard";
import ResellerDashboard from "../components/dashboard/ResellerDashboard";
import SalespersonDashboard from "../components/dashboard/SalespersonDashboard";
import OperatorDashboard from "../components/dashboard/OperatorDashboard";
import RenewalsSummaryCard from "../components/dashboard/RenewalsSummaryCard";
import GoalsVsCommissionsChart from "../components/dashboard/GoalsVsCommissionsChart";
import CommissionsBySalespersonPanel from "../components/dashboard/CommissionsBySalespersonPanel";
import RenewalTaskAssistantChat from "../components/dashboard/RenewalTaskAssistantChat";

export default function Dashboard() {
  const { user, userRole } = useOutletContext();
  const [data, setData] = useState({ policies: [], quotes: [], clients: [], resellers: [], goals: [], renewals: [], commissions: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [policies, quotes, clients, resellers, goals, renewals, commissions] = await Promise.all([
        base44.entities.Policy.list("-created_date", 200),
        base44.entities.Quote.list("-created_date", 200),
        base44.entities.Client.list("-created_date", 200),
        base44.entities.Reseller.list("-created_date", 50),
        base44.entities.Goal.list("-created_date", 50),
        base44.entities.Renewal.list("-created_date", 200),
        base44.entities.Commission.list("-created_date", 200),
      ]);
      setData({ policies, quotes, clients, resellers, goals, renewals, commissions });
      setLoading(false);
    };
    load();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6">
      {userRole === "master" && <MasterDashboard data={data} user={user} />}
      {userRole === "admin_revenda" && <ResellerDashboard data={data} user={user} />}
      {userRole === "backoffice" && <OperatorDashboard data={data} user={user} />}
      {!["master", "admin_revenda", "backoffice"].includes(userRole) && <SalespersonDashboard data={data} user={user} />}

      {userRole !== "admin_revenda" && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RenewalsSummaryCard renewals={data.renewals} />
            <GoalsVsCommissionsChart goals={data.goals} commissions={data.commissions} />
          </div>

          <RenewalTaskAssistantChat user={user} />
        </>
      )}

      {userRole === "master" && <CommissionsBySalespersonPanel commissions={data.commissions} />}
    </div>
  );
}