import { useCallback, useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { canUser } from "@/lib/permissions";
import {
  buildComparison,
  buildProductionRecords,
  homeToday,
  pendingContacts,
  pendingTasks,
  periodForMonth,
  sellerNameResolver,
  sellerRows,
} from "@/lib/homeOverview";

// Papéis que já enxergam produção de outras pessoas (o filtro de vendedor só
// aparece para eles). O alcance dos registros continua sendo o das regras de
// acesso existentes — nenhuma consulta aqui amplia permissão.
const OPEN_SCOPE_ROLES = ["master", "admin", "backoffice"];
const RESELLER_SCOPE_ROLES = ["admin_revenda", "revenda"];

export default function useHomeOverview(user) {
  const [monthKey, setMonthKey] = useState(() => homeToday().slice(0, 7));
  const [seller, setSeller] = useState("todos");
  const [sellers, setSellers] = useState([]);
  const [raw, setRaw] = useState({ policies: [], quotes: [], movements: [], tasks: [], opportunities: [] });
  const [status, setStatus] = useState({ loading: true, error: null, taskError: false, crmError: false });

  // Revenda só lista os vendedores da própria revenda (e sem vínculo, não lista ninguém).
  const resellerId = RESELLER_SCOPE_ROLES.includes(user?.role) ? user?.reseller_id : null;
  const canFilterSeller =
    OPEN_SCOPE_ROLES.includes(user?.role) || (RESELLER_SCOPE_ROLES.includes(user?.role) && !!resellerId);
  const canReadTasks = canUser(user, "tasks", "read");
  const canReadCrm = canUser(user, "crm", "read");

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setStatus((s) => ({ ...s, loading: true, error: null }));
      const results = await Promise.allSettled([
        base44.entities.Policy.list("-created_date", 1000),
        base44.entities.Quote.filter({ status: "negocio_efetivado" }, { limit: 1000 }),
        base44.entities.PolicyMovement.list("-created_date", 2000),
        canReadTasks ? base44.entities.Task.list("-updated_date", 500) : Promise.resolve([]),
        canReadCrm ? base44.entities.CRMOpportunity.list("-updated_date", 500) : Promise.resolve([]),
      ]);

      const valueOf = (index) => (results[index].status === "fulfilled" ? results[index].value : null);
      const quotesPage = valueOf(1);

      if (results[0].status === "rejected" || results[1].status === "rejected") {
        setStatus({ loading: false, error: "Não foi possível carregar a produção.", taskError: false, crmError: false });
        return;
      }

      setRaw({
        policies: valueOf(0) || [],
        quotes: quotesPage?.items || [],
        movements: valueOf(2) || [],
        tasks: valueOf(3) || [],
        opportunities: valueOf(4) || [],
      });
      setStatus({
        loading: false,
        error: null,
        taskError: results[3].status === "rejected",
        crmError: results[4].status === "rejected",
      });
    },
    [canReadTasks, canReadCrm]
  );

  useEffect(() => {
    load();
  }, [load]);

  // Mantém o painel coerente com o restante do app sem uma segunda base de dados.
  useEffect(() => {
    const interval = setInterval(() => load(true), 120000);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    if (!canFilterSeller) return;
    let active = true;
    base44.functions
      .invoke("listUsersByRole", { role: "vendedor" })
      .then((res) => {
        if (!active) return;
        const list = res?.data?.users || [];
        setSellers(resellerId ? list.filter((s) => s.reseller_id === resellerId) : list);
      })
      .catch(() => {
        if (active) setSellers([]);
      });
    return () => {
      active = false;
    };
  }, [canFilterSeller, resellerId]);

  const data = useMemo(() => {
    const period = periodForMonth(monthKey);
    const production = buildProductionRecords(raw);
    const matchesSeller = (email) =>
      seller === "todos" || (seller === "sem-vendedor" ? !email : email === seller);
    const scopedProduction = production.filter((p) => matchesSeller(p.salesperson_email));
    const contacts = pendingContacts(raw.opportunities, period.current.end).filter((o) => matchesSeller(o.salesperson_email));
    const tasks = pendingTasks(raw.tasks, period.current.end).filter((t) => matchesSeller(t.assignee_email));
    const nameOf = sellerNameResolver(sellers, user);
    const comparison = buildComparison(scopedProduction, period);
    const rows = sellerRows(scopedProduction, period, nameOf);
    const totalPremium = comparison.premium.current;
    const totalPolicies = comparison.count.current;

    return {
      period,
      comparison,
      rows,
      totalPremium,
      totalPolicies,
      contacts,
      contactsLate: contacts.filter((c) => c.daysLate !== null && c.daysLate > 0).length,
      tasks,
      tasksOverdue: tasks.filter((t) => t.daysLate !== null && t.daysLate > 0).length,
      tasksPriority: tasks.filter((t) => t.priority === "high").length,
      nameOf,
      today: homeToday(),
    };
  }, [raw, monthKey, seller, sellers, user]);

  return {
    ...data,
    loading: status.loading,
    error: status.error,
    taskError: status.taskError,
    crmError: status.crmError,
    monthKey,
    setMonthKey,
    seller,
    setSeller,
    sellers,
    canFilterSeller,
    canReadTasks,
    canReadCrm,
    reload: () => load(),
  };
}