import { Calendar, CheckCircle2, AlertTriangle, Target } from "lucide-react";
import CrmKpiCard from "@/components/crm/CrmKpiCard";
import { crmToday, terminalStages } from "@/lib/crmWorkspace";

// Resumo operacional de visitas e retornos — complementa os KPIs do pipeline
// (pipeline potencial, sem movimento, prontas, em cotação, propostas) que já
// vivem dentro de CrmRecordsTable. Cálculo a partir das listas já carregadas
// no escopo do usuário/filtro ativo.
export default function CrmVisitsSummary({ tasks, opps }) {
  const hoje = crmToday();
  const compromissosHoje = (tasks || []).filter((t) => (t.due_date || "").slice(0, 10) === hoje && !t.completed);
  const realizadosHoje = (tasks || []).filter((t) => t.completed && (t.completed_at || "").slice(0, 10) === hoje);
  const ativas = (opps || []).filter((o) => !terminalStages.includes(o.stage) && !o.agenda_concluded);
  const vencidos = ativas.filter((o) => {
    const d = (o.next_followup || "").slice(0, 10);
    return d && d < hoje;
  });
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <CrmKpiCard label="Compromissos hoje" value={compromissosHoje.length} sub="agendados, não concluídos" tone="blue" icon={Calendar} />
      <CrmKpiCard label="Realizados hoje" value={realizadosHoje.length} sub="concluídos na data" tone="green" icon={CheckCircle2} />
      <CrmKpiCard label="Retornos vencidos" value={vencidos.length} sub="ativos sem retorno" tone="orange" icon={AlertTriangle} />
      <CrmKpiCard label="Meta de visitas" value="A configurar" sub="em /goals" tone="purple" icon={Target} />
    </div>
  );
}