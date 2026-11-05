import { FileCheck2, Wallet, MessageCircle, ListChecks } from "lucide-react";
import StatCard from "@/components/shared/StatCard";
import { formatBRL } from "@/lib/revendaHomeMetrics";

export default function RevendaKpis({ monthName, monthPolicies, monthPremium, pendingContacts, pendingTaskCount }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <StatCard
        icon={FileCheck2}
        label={`Apólices emitidas · ${monthName}`}
        value={monthPolicies}
        sub="vigências iniciadas no mês"
        color="primary"
      />
      <StatCard
        icon={Wallet}
        label="Prêmio realizado no mês"
        value={formatBRL(monthPremium)}
        sub="sem comissão"
        color="secondary"
      />
      <StatCard
        icon={MessageCircle}
        label="Contatos pendentes"
        value={pendingContacts}
        sub="CRM vencidos ou para hoje"
        color="chart3"
      />
      <StatCard
        icon={ListChecks}
        label="Tarefas a executar"
        value={pendingTaskCount}
        sub="ainda não concluídas"
        color="chart4"
      />
    </div>
  );
}