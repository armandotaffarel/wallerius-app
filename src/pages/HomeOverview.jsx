import { useOutletContext, useNavigate } from "react-router-dom";
import { Wallet, FileCheck2, MessageCircle, ListChecks, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { canUser } from "@/lib/permissions";
import { formatBRL, monthShort, monthTitle } from "@/lib/homeOverview";
import useHomeOverview from "@/hooks/useHomeOverview";
import HomeFilters from "@/components/home/HomeFilters";
import HomeKpiCard from "@/components/home/HomeKpiCard";
import HomeEvolutionChart from "@/components/home/HomeEvolutionChart";
import HomeSellerTable from "@/components/home/HomeSellerTable";
import HomeContactsList from "@/components/home/HomeContactsList";
import HomeQuoteConversion from "@/components/home/HomeQuoteConversion";
import HomeTasksList from "@/components/home/HomeTasksList";

const pctTag = (v, suffix = "%") => {
  if (!v.hasBase) return { text: "Sem base", direction: "flat" };
  const sign = v.diff > 0 ? "↑ " : v.diff < 0 ? "↓ " : "";
  return { text: `${sign}${Math.abs(v.pct).toLocaleString("pt-BR")}${suffix}`, direction: v.direction };
};

export default function HomeOverview() {
  const { user } = useOutletContext();
  const navigate = useNavigate();
  const vm = useHomeOverview(user);

  const showProduction = canUser(user, "policies", "read") || canUser(user, "quotes", "read") || ["master", "admin"].includes(user?.role);
  const showCrm = vm.canReadCrm;
  const showTasks = vm.canReadTasks;
  const policyLink = canUser(user, "gestao_apolices", "read")
    ? "/gestao-apolices"
    : canUser(user, "policies", "read")
    ? "/policies"
    : null;

  const premiumTag = pctTag(vm.comparison.premium);
  const countTag = pctTag(vm.comparison.count);

  // Título conforme o perfil: cada vendedor/revenda vê a própria visão geral.
  const isResellerProfile = ["revenda", "admin_revenda"].includes(user?.role);
  const isSalesProfile = ["vendedor", "preposto"].includes(user?.role);
  const pageTitle = isSalesProfile ? "Visão Geral Vendedor" : isResellerProfile ? "Visão Geral Revenda" : "Visão Geral Vendedor";
  const pageSubtitle = isSalesProfile || isResellerProfile
    ? "Seus números de produção, relacionamento e próximos passos."
    : "Produção, relacionamento e próximos passos.";

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-xl font-heading font-semibold text-foreground tracking-tight">{pageTitle}</h1>
          <p className="text-xs text-muted-foreground mt-1">{pageSubtitle}</p>
        </div>
        <HomeFilters
          monthKey={vm.monthKey}
          onMonthChange={(v) => vm.setMonthKey(v)}
          seller={vm.seller}
          onSellerChange={vm.setSeller}
          sellers={vm.sellers}
          resellers={vm.resellers}
          canFilterSeller={vm.canFilterSeller}
          onReload={vm.reload}
          loading={vm.loading}
        />
      </div>

      <p className="text-[11px] text-muted-foreground">
        Acumulado de <span className="font-medium text-foreground">{vm.period.currentLabel}</span> • comparativo:{" "}
        {vm.period.previousLabel}
        {vm.filterLabel && ` • filtro: ${vm.filterLabel}`}
      </p>

      {vm.error ? (
        <div className="bg-card border border-destructive/30 rounded-xl p-6 flex flex-col items-center gap-3 text-center">
          <AlertCircle className="h-5 w-5 text-destructive" />
          <p className="text-sm text-foreground">{vm.error}</p>
          <Button size="sm" variant="outline" onClick={vm.reload}>Tentar novamente</Button>
        </div>
      ) : vm.loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[104px] rounded-xl bg-card border border-border animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {showProduction && (
              <>
                <HomeKpiCard
                  icon={Wallet}
                  tone="secondary"
                  label={`Prêmio realizado · ${monthShort(vm.period.monthKey)}`}
                  value={formatBRL(vm.totalPremium)}
                  trend={vm.comparison.premium.hasBase ? premiumTag : null}
                  sub={
                    vm.comparison.premium.hasBase
                      ? `Anterior: ${formatBRL(vm.comparison.premium.previous)}`
                      : "Sem base de comparação"
                  }
                  onClick={policyLink ? () => navigate(policyLink) : undefined}
                />
                <HomeKpiCard
                  icon={FileCheck2}
                  tone="primary"
                  label="Apólices emitidas"
                  value={vm.totalPolicies}
                  trend={vm.comparison.count.hasBase ? countTag : null}
                  sub={
                    vm.comparison.count.hasBase
                      ? `Anterior: ${vm.comparison.count.previous}`
                      : "Sem base de comparação"
                  }
                  onClick={policyLink ? () => navigate(policyLink) : undefined}
                />
              </>
            )}
            {showCrm && (
              <HomeKpiCard
                icon={MessageCircle}
                tone={vm.contactsLate > 0 ? "warning" : "primary"}
                label="Contatos pendentes"
                value={vm.contacts.length}
                trend={vm.contactsLate > 0 ? { text: `${vm.contactsLate} em atraso`, direction: "down" } : null}
                sub="Retornos do CRM em aberto"
                onClick={() => navigate("/crm")}
              />
            )}
            {showTasks && (
              <HomeKpiCard
                icon={ListChecks}
                tone={vm.tasksPriority > 0 ? "warning" : "primary"}
                label="Tarefas a executar"
                value={vm.tasks.length}
                trend={vm.tasksPriority > 0 ? { text: `${vm.tasksPriority} prioritárias`, direction: "flat" } : null}
                sub={vm.tasksOverdue > 0 ? `${vm.tasksOverdue} em atraso` : "Nenhuma em atraso"}
                onClick={() => navigate("/crm?tab=agenda")}
              />
            )}
          </div>

          {!showProduction && !showCrm && !showTasks && (
            <div className="bg-card border border-border rounded-xl p-6 text-center text-sm text-muted-foreground">
              Seu perfil não possui indicadores habilitados nesta tela.
            </div>
          )}

          {showProduction && (
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              <HomeEvolutionChart
                comparison={vm.comparison}
                period={vm.period}
                className={vm.canFilterSeller ? "" : "xl:col-span-3"}
              />
              {vm.canFilterSeller && (
                <HomeSellerTable
                  rows={vm.rows}
                  totalPremium={vm.totalPremium}
                  onSelectSeller={vm.setSeller}
                  activeSeller={vm.seller}
                />
              )}
            </div>
          )}

          <HomeQuoteConversion quotes={vm.requestedQuotes} monthKey={vm.period.monthKey} monthName={monthTitle(vm.period.monthKey)} />

          {(showCrm || showTasks) && (
            <div className={`grid grid-cols-1 gap-4 ${showCrm && showTasks ? "xl:grid-cols-2" : ""}`}>
              {showCrm && (
                <HomeContactsList
                  contacts={vm.contacts}
                  contactsLate={vm.contactsLate}
                  nameOf={vm.nameOf}
                  period={vm.period}
                  today={vm.today}
                  error={vm.crmError}
                />
              )}
              {showTasks && (
                <HomeTasksList
                  tasks={vm.tasks}
                  tasksOverdue={vm.tasksOverdue}
                  nameOf={vm.nameOf}
                  period={vm.period}
                  error={vm.taskError}
                />
              )}
            </div>
          )}

          <p className="text-[10px] text-muted-foreground leading-relaxed">
            Comparação entre os mesmos dias de cada mês. A produção segue a regra já usada no app: apólices emitidas
            somadas aos negócios efetivados ainda sem apólice, pela data de início de vigência, com movimentações
            (endossos e cancelamentos) aplicadas. Nenhum indicador inclui comissão.
          </p>
        </>
      )}
    </div>
  );
}