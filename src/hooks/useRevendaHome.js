import { useCallback, useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// Dados da tela inicial da revenda: produção (apólices + negócios efetivados),
// pendências comerciais, tarefas e a equipe de vendedores (para usar o apelido como nome).
export default function useRevendaHome(resellerId) {
  const [data, setData] = useState({
    policies: [],
    quotes: [],
    allQuotes: [],
    crm: [],
    tasks: [],
    sellers: [],
    reseller: null,
    resellers: [],
  });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const resellers = await base44.entities.Reseller.list("name").catch(() => []);
    if (!resellerId) {
      setData((prev) => ({ ...prev, resellers, reseller: null }));
      setLoading(false);
      return;
    }
    setLoading(true);
    const [policiesPage, quotesPage, allQuotesPage, crmPage, tasksPage, sellersRes] = await Promise.all([
      base44.entities.Policy.filter({ reseller_id: resellerId }, { sort: "-created_date", limit: 500 }),
      base44.entities.Quote.filter(
        { reseller_id: resellerId, status: "negocio_efetivado" },
        { sort: "-created_date", limit: 500 }
      ),
      base44.entities.Quote.filter({ reseller_id: resellerId }, { sort: "-created_date", limit: 500 }),
      base44.entities.CRMOpportunity.filter({ reseller_id: resellerId }, { limit: 500 }),
      base44.entities.Task.filter({ reseller_id: resellerId }, { limit: 500 }),
      base44.functions.invoke("listUsersByRole", { role: "vendedor" }).catch(() => null),
    ]);

    const sellers = ((sellersRes?.data?.users) || []).filter((u) => u.reseller_id === resellerId);

    setData({
      policies: policiesPage?.items || [],
      quotes: quotesPage?.items || [],
      allQuotes: allQuotesPage?.items || [],
      crm: crmPage?.items || [],
      tasks: tasksPage?.items || [],
      sellers,
      reseller: resellers.find((r) => r.id === resellerId) || null,
      resellers,
    });
    setLoading(false);
  }, [resellerId]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...data, loading, reload: load };
}