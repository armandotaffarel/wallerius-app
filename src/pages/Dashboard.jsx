import { useState, useEffect, useMemo, useCallback } from "react";
import { useOutletContext } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Filter, X } from "lucide-react";
import MasterDashboard from "@/components/dashboard/MasterDashboard";
import MasterDashboardSkeleton from "@/components/dashboard/executive/MasterDashboardSkeleton";
import ResellerDashboard from "../components/dashboard/ResellerDashboard";
import SalespersonDashboard from "../components/dashboard/SalespersonDashboard";
import OperatorDashboard from "../components/dashboard/OperatorDashboard";
import GestorGrupoDashboard from "../components/dashboard/GestorGrupoDashboard";
import RenewalsPanel from "../components/dashboard/RenewalsPanel";
import TaskReturnDateAlert from "../components/dashboard/TaskReturnDateAlert";
import RenewalTaskAssistantChat from "../components/dashboard/RenewalTaskAssistantChat";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { afterReset } from "@/lib/reportsDataFilters";
import { createProductionFilter } from "@/lib/productionEligibility";
import { indexMovementsByPolicy, applyMovementsToPolicies } from "@/lib/policyMovementEnricher";
import { coalesce } from "@/lib/coalesce";

export default function Dashboard() {
  const { user, userRole } = useOutletContext();
  const [rawData, setRawData] = useState({ policies: [], quotes: [], clients: [], resellers: [], goals: [], renewals: [], tasks: [], movements: [] });
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [selectedReseller, setSelectedReseller] = useState("todos");

  const loadAll = useCallback(async () => {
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
    if (userRole === "master") {
      try {
        const res = await base44.functions.invoke("listAllUsersBasic", {});
        const users = res?.data?.users || [];
        setUserMap(Object.fromEntries(users.map((u) => [u.email, u.nickname || u.display_name || u.full_name])));
      } catch (e) {
        // ignore
      }
    }
  }, [userRole]);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Recarga automática a cada 1 minuto: garante que o Dashboard (operador/master)
  // reflita cotações, apólices, tarefas e movimentações mesmo se o usuário
  // mantiver a aba aberta sem interação ou se a subscrição realtime perder
  // algum evento. Não mostra spinner — apenas substitui os dados em silêncio.
  useEffect(() => {
    const interval = setInterval(() => { loadAll(); }, 60 * 1000);
    return () => clearInterval(interval);
  }, [loadAll]);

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
    const reloadTasks = async () => {
      const tasksRaw = await base44.entities.Task.list("-created_date", 300);
      setRawData((prev) => ({ ...prev, tasks: tasksRaw }));
    };
    // Rajadas de gravação são agrupadas: no máximo 1 refetch por coleção a cada 2s,
    // em vez de um refetch completo por evento.
    const qQuotes = coalesce(reloadQuotes, 2000);
    const qPolicies = coalesce(reloadPolicies, 2000);
    const qMovements = coalesce(reloadMovements, 2000);
    const qTasks = coalesce(reloadTasks, 2000);
    const onQuote = (ev) => { if (ev && ev.type) qQuotes(); };
    const onPolicy = (ev) => { if (ev && ev.type) qPolicies(); };
    const onMovement = (ev) => { if (ev && ev.type) qMovements(); };
    const onTask = (ev) => { if (ev && ev.type) qTasks(); };
    const unsubs = [
      base44.entities.Quote.subscribe(onQuote),
      base44.entities.Policy.subscribe(onPolicy),
      base44.entities.PolicyMovement.subscribe(onMovement),
      base44.entities.Task.subscribe(onTask),
    ];
    return () => {
      unsubs.forEach((u) => u && typeof u === "function" && u());
      qQuotes.cancel(); qPolicies.cancel(); qMovements.cancel(); qTasks.cancel();
    };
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
    ).filter(createProductionFilter(rawData.movements, rawData.policies));
    return { ...scoped, policies };
  }, [rawData, selectedReseller, showResellerFilter, movementsByPolicy]);

  // Dados sem o recorte do filtro de revenda, usados para comparações entre todas as revendas
  // (ex: Ranking Geral), que não fazem sentido quando calculadas a partir de uma única revenda selecionada.
  const allResellersData = useMemo(() => {
    const effectuatedAsPolicies = rawData.quotes.filter((q) => q.status === "negocio_efetivado").map(quoteToPolicyLike);
    const policies = applyMovementsToPolicies(
      [...rawData.policies, ...effectuatedAsPolicies],
      movementsByPolicy
    ).filter(createProductionFilter(rawData.movements, rawData.policies));
    return { ...rawData, policies };
  }, [rawData, movementsByPolicy]);

  if (loading && userRole === "master") return <MasterDashboardSkeleton />;
  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );

  if (userRole === "master") return (
    <MasterDashboard
      data={data}
      allResellersData={allResellersData}
      onRefresh={loadAll}
      resellerFilter={{ value: selectedReseller, onChange: setSelectedReseller, options: rawData.resellers }}
      notices={<>
        <RenewalsPanel renewals={data.renewals} executive />
        <TaskReturnDateAlert tasks={data.tasks} userMap={userMap} executive />
      </>}
      assistant={<RenewalTaskAssistantChat user={user} executive />}
    />
  );

  return (
    <div className="space-y-6">
      {showResellerFilter && (
        <div className="flex items-center gap-3 bg-white border border-slate-200/70 rounded-xl pl-3 pr-2 py-1.5 shadow-[0_1px_2px_rgba(15,40,23,0.04)] flex-wrap">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#0b3320] shrink-0">
            <Filter className="h-3.5 w-3.5 text-[#b89554]" />
            Filtros
          </div>
          <div className="w-px h-5 bg-slate-200 shrink-0" />
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 shrink-0">Revenda</span>
            <Select value={selectedReseller} onValueChange={setSelectedReseller}>
              <SelectTrigger className="w-60 bg-transparent border-0 text-sm px-1 h-8 shadow-none hover:bg-slate-50 focus:ring-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas as revendas</SelectItem>
                {rawData.resellers.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selectedReseller !== "todos" && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedReseller("todos")}
              className="ml-auto text-xs h-7 px-2 text-slate-500 hover:text-[#0b3320] hover:bg-slate-50"
            >
              <X className="h-3 w-3" />
              Limpar filtros
            </Button>
          )}
        </div>
      )}

      <RenewalsPanel renewals={data.renewals} />
      <TaskReturnDateAlert tasks={data.tasks} userMap={userMap} />

      {userRole === "admin_revenda" && <ResellerDashboard data={data} user={user} />}
      {userRole === "backoffice" && <OperatorDashboard data={data} user={user} />}
      {userRole === "gestor_grupo" && <GestorGrupoDashboard user={user} />}
      {!["master", "admin_revenda", "backoffice", "gestor_grupo"].includes(userRole) && <SalespersonDashboard data={data} user={user} />}

      {userRole !== "admin_revenda" && <RenewalTaskAssistantChat user={user} />}
    </div>
  );
}