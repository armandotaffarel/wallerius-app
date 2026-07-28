import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import MasterDashboard from "../components/dashboard/MasterDashboard";
import ResellerDashboard from "../components/dashboard/ResellerDashboard";
import SalespersonDashboard from "../components/dashboard/SalespersonDashboard";
import OperatorDashboard from "../components/dashboard/OperatorDashboard";
import RenewalsPanel from "../components/dashboard/RenewalsPanel";
import TaskReturnDateAlert from "../components/dashboard/TaskReturnDateAlert";
import GoalsVsCommissionsChart from "../components/dashboard/GoalsVsCommissionsChart";
import RenewalTaskAssistantChat from "../components/dashboard/RenewalTaskAssistantChat";

// Processos de cotação fechados diretamente (status "negocio_efetivado") não passam pela
// emissão formal de apólice, então nunca geram um registro em Policy — sem isso, esses negócios
// fechados nunca eram contabilizados nos dashboards. Aqui eles são convertidos para o mesmo
// formato usado pelas apólices para entrar nos mesmos totais e gráficos.
function quoteToPolicyLike(q) {
  return {
    id: `quote-${q.id}`,
    policy_number: q.process_number,
    insurer: q.closed_insurer || q.insurer,
    insurance_line: q.type,
    premium: q.net_premium || q.total_premium || 0,
    net_premium: q.net_premium || 0,
    start_date: q.closing_coverage_start || q.updated_date,
    end_date: "",
    client_id: q.client_id || "",
    client_name: q.client_name,
    reseller_id: q.reseller_id,
    salesperson_email: q.salesperson_email,
    salesperson_name: q.salesperson_name,
    status: "active",
    commission_rate: q.commission_rate_worked || 0,
    commission_value: q.worked_commission || 0,
    documents: [],
  };
}

export default function Dashboard() {
  const { user, userRole } = useOutletContext();
  const [rawData, setRawData] = useState({ policies: [], quotes: [], clients: [], resellers: [], goals: [], renewals: [], tasks: [] });
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedReseller, setSelectedReseller] = useState("todos");

  useEffect(() => {
    const load = async () => {
      const [policies, quotes, clients, resellers, goals, renewals, tasks] = await Promise.all([
        base44.entities.Policy.list("-created_date", 200),
        base44.entities.Quote.list("-created_date", 200),
        base44.entities.Client.list("-created_date", 200),
        base44.entities.Reseller.list("-created_date", 50),
        base44.entities.Goal.list("-created_date", 50),
        base44.entities.Renewal.list("-created_date", 200),
        base44.entities.Task.list("-created_date", 300),
      ]);
      setRawData({ policies, quotes, clients, resellers, goals, renewals, tasks });
      setLoading(false);

      // Best-effort only: nickname lookup must never block the dashboard from loading.
      // base44.entities.User.list() is permission-restricted for the "master" app role
      // (it's not the platform's built-in "admin" role), so we use a service-role function instead.
      if (userRole === "master") {
        try {
          const res = await base44.functions.invoke("listAllUsersBasic", {});
          const users = res?.data?.users || [];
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
    const scoped = (!showResellerFilter || selectedReseller === "todos")
      ? rawData
      : {
          ...rawData,
          policies: rawData.policies.filter((p) => p.reseller_id === selectedReseller),
          quotes: rawData.quotes.filter((q) => q.reseller_id === selectedReseller),
          clients: rawData.clients.filter((c) => c.reseller_id === selectedReseller),
          renewals: rawData.renewals.filter((r) => r.reseller_id === selectedReseller),
          tasks: rawData.tasks.filter((t) => t.reseller_id === selectedReseller),
        };
    const effectuatedAsPolicies = scoped.quotes.filter((q) => q.status === "negocio_efetivado").map(quoteToPolicyLike);
    return { ...scoped, policies: [...scoped.policies, ...effectuatedAsPolicies] };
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

      <RenewalsPanel renewals={data.renewals} />
      <TaskReturnDateAlert tasks={data.tasks} userMap={userMap} />

      {userRole === "master" && <MasterDashboard data={data} user={user} />}
      {userRole === "admin_revenda" && <ResellerDashboard data={data} user={user} />}
      {userRole === "backoffice" && <OperatorDashboard data={data} user={user} />}
      {!["master", "admin_revenda", "backoffice"].includes(userRole) && <SalespersonDashboard data={data} user={user} />}

      {userRole === "master" && <GoalsVsCommissionsChart goals={data.goals} policies={data.policies} />}
      {userRole !== "admin_revenda" && <RenewalTaskAssistantChat user={user} />}
    </div>
  );
}