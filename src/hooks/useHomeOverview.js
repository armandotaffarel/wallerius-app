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
// Prefixo do filtro de revenda no seletor (o valor do Select é sempre string).
const RESELLER_PREFIX = "revenda:";

export default function useHomeOverview(user) {
  const [monthKey, setMonthKey] = useState(() => homeToday().slice(0, 7));
  const [seller, setSeller] = useState("todos");
  const [sellers, setSellers] = useState([]);
  // Revendas disponíveis para "ver como a revenda enxerga" (escopo da revenda inteira).
  const [resellers, setResellers] = useState([]);
  const [raw, setRaw] = useState({ policies: [], quotes: [], allQuotes: [], movements: [], tasks: [], opportunities: [] });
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
        base44.entities.Quote.list("-created_date", 1000),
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
        allQuotes: valueOf(5) || [],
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

  const canFilterReseller = OPEN_SCOPE_ROLES.includes(user?.role);

  useEffect(() => {
    if (!canFilterReseller) return;
    let active = true;
    base44.entities.Reseller.list("name")
      .then((list) => {
        if (active) setResellers(list || []);
      })
      .catch(() => {
        if (active) setResellers([]);
      });
    return () => {
      active = false;
    };
  }, [canFilterReseller]);

  const data = useMemo(() => {
    const period = periodForMonth(monthKey);
    const production = buildProductionRecords(raw);
    // O filtro aceita um vendedor (e-mail) ou uma revenda inteira ("revenda:<id>"),
    // que reproduz exatamente o que a revenda enxerga na própria tela inicial.
    const resellerFilterId = seller.startsWith(RESELLER_PREFIX) ? seller.slice(RESELLER_PREFIX.length) : null;
    const inScope = (email, resellerId) => {
      if (seller === "todos") return true;
      if (resellerFilterId) return resellerId === resellerFilterId;
      return seller === "sem-vendedor" ? !email : email === seller;
    };
    const scopedProduction = production.filter((p) => inScope(p.salesperson_email, p.reseller_id));
    const contacts = pendingContacts(raw.opportunities, period.current.end).filter((o) => inScope(o.salesperson_email, o.reseller_id));
    const tasks = pendingTasks(raw.tasks, period.current.end).filter((t) => inScope(t.assignee_email, t.reseller_id));
    // Isolamento: vendedor só vê as próprias cotações; revenda só as da própria revenda
    // (independente de outras regras de acesso que ampliem a leitura do registro).
    const isSalesRole = ["vendedor", "preposto"].includes(user?.role);
    const ownScope = (q) => {
      if (isSalesRole) {
        const mine = [q.salesperson_email, q.preposto_email, q.preposto1_vendedor_email, q.preposto2_vendedor_email];
        return !!user?.email && mine.includes(user.email);
      }
      if (RESELLER_SCOPE_ROLES.includes(user?.role)) return !!resellerId && q.reseller_id === resellerId;
      return true;
    };
    const requestedQuotes = (raw.allQuotes || [])
      .filter(ownScope)
      .filter((q) => inScope(q.salesperson_email, q.reseller_id));
    const nameOf = sellerNameResolver(sellers, user);
    const filterLabel =
      seller === "todos"
        ? null
        : resellerFilterId
        ? resellers.find((r) => r.id === resellerFilterId)?.name || "Revenda"
        : nameOf(seller);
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
      requestedQuotes,
      contacts,
      contactsLate: contacts.filter((c) => c.daysLate !== null && c.daysLate > 0).length,
      tasks,
      tasksOverdue: tasks.filter((t) => t.daysLate !== null && t.daysLate > 0).length,
      tasksPriority: tasks.filter((t) => t.priority === "high").length,
      nameOf,
      filterLabel,
      today: homeToday(),
    };
  }, [raw, monthKey, seller, sellers, resellers, user, resellerId]);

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
    resellers,
    canFilterSeller,
    canFilterReseller,
    canReadTasks,
    canReadCrm,
    reload: () => load(),
  };
}