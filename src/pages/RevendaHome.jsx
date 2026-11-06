import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Store } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import useRevendaHome from "@/hooks/useRevendaHome";
import RevendaKpis from "@/components/revenda/RevendaKpis";
import RevendaEvolucao from "@/components/revenda/RevendaEvolucao";
import RevendaVendedores from "@/components/revenda/RevendaVendedores";
import RevendaCrmPendentes from "@/components/revenda/RevendaCrmPendentes";
import HomeQuoteConversion from "@/components/home/HomeQuoteConversion";
import RevendaTarefas from "@/components/revenda/RevendaTarefas";
import { getUserDisplayName } from "@/lib/userDisplay";
import {
  buildResellerProduction,
  buildSellerRows,
  currentMonthKey,
  monthKeyOf,
  monthLabel,
  monthlySeries,
  pendingCrmContacts,
  pendingTasks,
} from "@/lib/revendaHomeMetrics";

// Tela inicial do perfil Revenda: produção da equipe, pendências comerciais
// e a evolução do mês contra o mês anterior.
export default function RevendaHome() {
  const { user, userRole } = useOutletContext();
  const [pickedReseller, setPickedReseller] = useState("");
  const canPickReseller = ["master", "admin", "backoffice"].includes(userRole);
  const ownResellerId = user?.reseller_id || user?.data?.reseller_id || "";
  const resellerId = ownResellerId || (canPickReseller ? pickedReseller : "");

  const { policies, quotes, allQuotes, crm, tasks, sellers, resellers, reseller, loading } = useRevendaHome(resellerId);

  const monthKey = currentMonthKey();
  const monthName = monthLabel(monthKey);

  const production = useMemo(() => buildResellerProduction(policies, quotes), [policies, quotes]);
  const sellerRows = useMemo(() => buildSellerRows(production, sellers, monthKey), [production, sellers, monthKey]);
  const series = useMemo(() => monthlySeries(production, 6, monthKey), [production, monthKey]);
  const contacts = useMemo(() => pendingCrmContacts(crm), [crm]);
  const openTasks = useMemo(() => pendingTasks(tasks), [tasks]);

  const monthRecords = production.filter((r) => monthKeyOf(r.start_date) === monthKey);
  const monthPremium = monthRecords.reduce((sum, r) => sum + (r.premium || 0), 0);
  const sellerNames = Object.fromEntries(sellerRows.map((r) => [r.email, r.name]));

  const resellerName = reseller?.name || user?.nickname || getUserDisplayName(user);

  if (!resellerId && !canPickReseller) {
    return (
      <div className="max-w-md mx-auto mt-16 bg-card border border-border rounded-xl p-6 text-center shadow-soft">
        <Store className="h-8 w-8 text-primary mx-auto mb-3" />
        <h1 className="text-base font-heading font-semibold text-foreground">Visão Geral Revenda</h1>
        <p className="text-xs text-muted-foreground mt-1">
          Seu perfil ainda não está vinculado a uma revenda. Peça ao Master para vincular a revenda no seu cadastro.
        </p>
      </div>
    );
  }

  if (canPickReseller && !resellerId) {
    return (
      <div className="max-w-md mx-auto mt-16 bg-card border border-border rounded-xl p-6 text-center shadow-soft">
        <Store className="h-8 w-8 text-primary mx-auto mb-3" />
        <h1 className="text-base font-heading font-semibold text-foreground">Visão Geral Revenda</h1>
        <p className="text-xs text-muted-foreground mt-1 mb-4">Selecione a revenda para visualizar o painel.</p>
        <Select value={pickedReseller} onValueChange={setPickedReseller}>
          <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar revenda..." /></SelectTrigger>
          <SelectContent>
            {resellers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Visão Geral Revenda</h1>
          <p className="text-sm text-muted-foreground mt-1">{resellerName} · produção, pendências e evolução</p>
        </div>
        {canPickReseller && (
          <Select value={resellerId} onValueChange={setPickedReseller}>
            <SelectTrigger className="w-60 h-9 bg-card"><SelectValue placeholder="Revenda" /></SelectTrigger>
            <SelectContent>
              {resellers.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      <RevendaKpis
        monthName={monthName}
        monthPolicies={monthRecords.length}
        monthPremium={monthPremium}
        pendingContacts={contacts.filter((c) => c.daysLate >= 0).length}
        pendingTaskCount={openTasks.length}
      />

      <RevendaEvolucao series={series} />

      <RevendaVendedores rows={sellerRows} monthName={monthName} />

      <HomeQuoteConversion quotes={allQuotes.filter((q) => q.reseller_id === resellerId)} monthKey={monthKey} monthName={monthName} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <RevendaCrmPendentes contacts={contacts} sellerNames={sellerNames} />
        <RevendaTarefas tasks={openTasks} sellerNames={sellerNames} />
      </div>
    </div>
  );
}