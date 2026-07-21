import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import MasterDashboard from "../components/dashboard/MasterDashboard";
import ResellerDashboard from "../components/dashboard/ResellerDashboard";
import SalespersonDashboard from "../components/dashboard/SalespersonDashboard";
import OperatorDashboard from "../components/dashboard/OperatorDashboard";
import RenewalsSummaryCard from "../components/dashboard/RenewalsSummaryCard";
import UrgentRenewalsAlert from "../components/dashboard/UrgentRenewalsAlert";
import TaskReturnDateAlert from "../components/dashboard/TaskReturnDateAlert";
import MonthlyPremiumComparisonChart from "../components/dashboard/MonthlyPremiumComparisonChart";
import GoalsVsCommissionsChart from "../components/dashboard/GoalsVsCommissionsChart";
import CommissionsBySalespersonPanel from "../components/dashboard/CommissionsBySalespersonPanel";
import MonthlyRevenueCommissionChart from "../components/dashboard/MonthlyRevenueCommissionChart";
import SalespersonProductivityPanel from "../components/dashboard/SalespersonProductivityPanel";
import RenewalTaskAssistantChat from "../components/dashboard/RenewalTaskAssistantChat";

export default function Dashboard() {
  const { user, userRole } = useOutletContext();
  const [rawData, setRawData] = useState({ policies: [], quotes: [], clients: [], resellers: [], goals: [], renewals: [], commissions: [], tasks: [] });
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedReseller, setSelectedReseller] = useState("todos");

  useEffect(() => {
    const load = async () => {
      const [policies, quotes, clients, resellers, goals, renewals, commissions, tasks] = await Promise.all([
        base44.entities.Policy.list("-created_date", 200),
        base44.entities.Quote.list("-created_date", 200),
        base44.entities.Client.list("-created_date", 200),
        base44.entities.Reseller.list("-created_date", 50),
        base44.entities.Goal.list("-created_date", 50),
        base44.entities.Renewal.list("-created_date", 200),
        base44.entities.Commission.list("-created_date", 200),
        base44.entities.Task.list("-created_date", 300),
      ]);
      setRawData({ policies, quotes, clients, resellers, goals, renewals, commissions, tasks });
      setLoading(false);

      // Best-effort only: nickname lookup must never block the dashboard from loading
      // (User.list() can be permission-restricted for some roles).
      if (userRole === "master") {
        try {
          const users = await base44.entities.User.list();
          setUserMap(Object.fromEntries(users.map((u) => [u.email, u.nickname || u.display_name || u.full_name])));
        } catch (e) {
          // ignore
        }
      }
    };
    load();
  }, [userRole]);

  const showResellerFilter = ["master", "backoffice"].includes(userRole);

  const data = useMemo(() => {
    if (!showResellerFilter || selectedReseller === "todos") return rawData;
    return {
      ...rawData,
      policies: rawData.policies.filter((p) => p.reseller_id === selectedReseller),
      quotes: rawData.quotes.filter((q) => q.reseller_id === selectedReseller),
      clients: rawData.clients.filter((c) => c.reseller_id === selectedReseller),
      renewals: rawData.renewals.filter((r) => r.reseller_id === selectedReseller),
      commissions: rawData.commissions.filter((c) => c.reseller_id === selectedReseller),
      tasks: rawData.tasks.filter((t) => t.reseller_id === selectedReseller),
    };
  }, [rawData, selectedReseller, showResellerFilter]);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="space-y-6">
      {showResellerFilter && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Preposto / Revenda:</span>
          <Select value={selectedReseller} onValueChange={setSelectedReseller}>
            <SelectTrigger className="w-64 bg-muted/50 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos</SelectItem>
              {rawData.resellers.map((r) => (
                <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <UrgentRenewalsAlert renewals={data.renewals} />
      <TaskReturnDateAlert tasks={data.tasks} userMap={userMap} />

      {userRole === "master" && <MasterDashboard data={data} user={user} />}
      {userRole === "admin_revenda" && <ResellerDashboard data={data} user={user} />}
      {userRole === "backoffice" && <OperatorDashboard data={data} user={user} />}
      {!["master", "admin_revenda", "backoffice"].includes(userRole) && <SalespersonDashboard data={data} user={user} />}

      {userRole !== "admin_revenda" && (
        <>
          {userRole === "master" && <MonthlyPremiumComparisonChart policies={data.policies} />}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RenewalsSummaryCard renewals={data.renewals} />
            <GoalsVsCommissionsChart goals={data.goals} commissions={data.commissions} />
          </div>

          <RenewalTaskAssistantChat user={user} />
        </>
      )}

      {userRole === "master" && <MonthlyRevenueCommissionChart policies={data.policies} commissions={data.commissions} />}

      {userRole === "master" && <SalespersonProductivityPanel quotes={data.quotes} />}

      {userRole === "master" && <CommissionsBySalespersonPanel commissions={data.commissions} />}
    </div>
  );
}