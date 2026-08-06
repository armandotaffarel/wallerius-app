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
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { afterReset } from "@/lib/reportsDataFilters";
import { indexMovementsByPolicy, applyMovementsToPolicies } from "@/lib/policyMovementEnricher";

export default function Dashboard() {
  const { user, userRole } = useOutletContext();
  const [rawData, setRawData] = useState({ policies: [], quotes: [], clients: [], resellers: [], goals: [], renewals: [], tasks: [], movements: [] });
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedReseller, setSelectedReseller] = useState("todos");

  useEffect(() => {
    const load = async () => {
      const [policiesRaw, quotesRaw, clients, resellers, goals, renewals, tasks, movementsRaw] = await Promise.all([
        base44.entities.Policy.list("-created_date", 500),
        base44.entities.Quote.list("-created_date", 500),
        base44.entities.Client.list("-created_date", 200),
        base44.entities.Reseller.list("-created_date", 50),
        base44.entities.Goal.list("-created_date", 50),
        base44.entities.Renewal.list("-created_date", 200),
        base44.entities.Task.list("-created_date", 300),
        base44.entities.PolicyMovement.list("-created_date", 2000).catch(() => []),
      ]);
      const policies = policiesRaw.filter(afterReset);
      const quotes = quotesRaw.filter(afterReset);
      setRawData({ policies, quotes, clients, resellers, goals, renewals, tasks, movements: movementsRaw });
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

  // Atualização em tempo real: quando uma cotação/apólice/movimentação é criada,
  // alterada ou removida (ex.: edição de fechamento via "Editar Fechamento"),
  // recarregamos apenas a coleção afetada para o Dashboard refletir o novo dado
  // sem precisar sair e voltar da página.
  useEffect(() => {
    const reloadQuotes = async () => {
      const quotesRaw = await base44.entities.Quote.list("-created_date", 500);
      setRawData((prev) => ({ ...prev, quotes: quotesRaw.filter(afterReset) }));
    };
    const reloadPolicies = async () => {
      const policiesRaw = await base44.entities.Policy.list("-created_date", 500);
      setRawData((prev) => ({ ...prev, policies: policiesRaw.filter(afterReset) }));
    };
    const reloadMovements = async () => {
      const movementsRaw = await base44.entities.PolicyMovement.list("-created_date", 2000).catch(() => []);
      setRawData((prev) => ({ ...prev, movements: movementsRaw }));
    };
    const onQuote = (ev) => { if (ev && ev.type) reloadQuotes(); };
    const onPolicy = (ev) => { if (ev && ev.type) reloadPolicies(); };
    const onMovement = (ev) => { if (ev && ev.type) reloadMovements(); };
    const unsubs = [
      base44.entities.Quote.subscribe(onQuote),
      base44.entities.Policy.subscribe(onPolicy),
      base44.entities.PolicyMovement.subscribe(onMovement),
    ];
    return () => unsubs.forEach((u) => u && typeof u === "function" && u());
  }, []);

  const showResellerFilter = ["master", "backoffice"].includes(userRole);

  const movementsByPolicy = useMemo(
    () => indexMovementsByPolicy(rawData.movements),
    [rawData.movements]
  );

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
    // Movimentações pós-emissão (endossos, cancelamentos, estornos) são aplicadas
    // algebricamente sobre prêmio/comissão/status — KPIs vigentes refletem ajustes.
    const policies = applyMovementsToPolicies(
      [...scoped.policies, ...effectuatedAsPolicies],
      movementsByPolicy
    );
    return { ...scoped, policies };
  }, [rawData, selectedReseller, showResellerFilter, movementsByPolicy]);

  // Dados sem o recorte do filtro de revenda, usados para comparações entre todas as revendas
  // (ex: Ranking Geral), que não fazem sentido quando calculadas a partir de uma única revenda selecionada.
  const allResellersData = useMemo(() => {
    const effectuatedAsPolicies = rawData.quotes.filter((q) => q.status === "negocio_efetivado").map(quoteToPolicyLike);
    const policies = applyMovementsToPolicies(
      [...rawData.policies, ...effectuatedAsPolicies],
      movementsByPolicy
    );
    return { ...rawData, policies };
  }, [rawData, movementsByPolicy]);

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

      {userRole === "master" && <MasterDashboard data={data} allResellersData={allResellersData} user={user} />}
      {userRole === "admin_revenda" && <ResellerDashboard data={data} user={user} />}
      {userRole === "backoffice" && <OperatorDashboard data={data} user={user} />}
      {!["master", "admin_revenda", "backoffice"].includes(userRole) && <SalespersonDashboard data={data} user={user} />}

      {userRole === "master" && <GoalsVsCommissionsChart goals={data.goals} policies={data.policies} />}
      {userRole !== "admin_revenda" && <RenewalTaskAssistantChat user={user} />}
    </div>
  );
}