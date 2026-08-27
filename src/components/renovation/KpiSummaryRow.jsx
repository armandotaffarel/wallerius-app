import {
  Store, CalendarClock, ListChecks, FileText, Users, RefreshCw
} from "lucide-react";
import { fmtBRL } from "@/lib/renovationConstants";

// Linha de KPIs (6 cards) — resume os "campos" independentes da rotina:
// Reservas Maiores, Menores 15 dias, Tarefas Hoje, Cotações para apresentar,
// Pendências com cliente e Renovações no mês.
export default function KpiSummaryRow({ renovations }) {
  const active = renovations.filter((r) => r.status_geral === "ativo");
  const TODAY = new Date().toISOString().slice(0, 10);
  const ym = TODAY.slice(0, 7);

  // 1. Reservas Maiores — processos ativos com entrada(s) de mercado.
  const reservasMaiores = active.filter((r) => (r.mercado_segurador || []).length > 0);
  const aguardandoRetorno = reservasMaiores.reduce(
    (acc, r) => acc + (r.mercado_segurador || []).filter((m) =>
      ["aguardando_analise", "info_adicional_solicitada", "em_subscricao", "cotacao_enviada", "pendencia_respondida"].includes(m.status)
    ).length,
    0
  );

  // 2. Menores 15 dias — ativos com days entre 0 e 15.
  const menores15 = active.filter((r) => r.days != null && r.days >= 0 && r.days <= 15);
  const venc5 = menores15.filter((r) => r.days <= 5).length;

  // 3. Tarefas Hoje — com prazo_resolucao == hoje.
  const tarefasHoje = active.filter((r) => r.prazo_resolucao === TODAY);
  const tarefasUrgentes = tarefasHoje.filter((r) => r.priority === "urgente" || r.priority === "alta").length;

  // 4. Cotações para apresentar — etapas de proposta/apresentação/comparativo.
  const cotApresentar = active.filter((r) =>
    ["propostas_recebidas", "comparativo_tecnico", "apresentacao"].includes(r.etapa)
  );
  const cotPremium = cotApresentar.reduce((acc, r) => acc + (r.premium_current || 0), 0);

  // 5. Pendências com cliente — bloqueio = aguardando_cliente.
  const pendCliente = active.filter((r) => r.bloqueio === "aguardando_cliente");
  const docsPend = pendCliente.reduce(
    (acc, r) => acc + (r.qar_items || []).filter((q) => ["pendente", "em_andamento", "desatualizado"].includes(q.status)).length,
    0
  );

  // 6. Renovações no mês — ativos com due_date neste mês.
  const renovMes = active.filter((r) => r.due_date && r.due_date.slice(0, 7) === ym);
  const renovPremium = renovMes.reduce((acc, r) => acc + (r.premium_current || 0), 0);

  const cards = [
    { icon: Store, label: "Reservas Maiores", value: reservasMaiores.length, sub: `${aguardandoRetorno} aguardando retorno`, color: "chart2" },
    { icon: CalendarClock, label: "Menores 15 dias", value: menores15.length, sub: `${venc5} vencendo até 5 dias`, color: "chart3" },
    { icon: ListChecks, label: "Tarefas Hoje", value: tarefasHoje.length, sub: `${tarefasUrgentes} urgentes`, color: "primary" },
    { icon: FileText, label: "Cotações p/ apresentar", value: cotApresentar.length, sub: `${fmtBRL(cotPremium)} em prêmios`, color: "chart4" },
    { icon: Users, label: "Pendências c/ cliente", value: pendCliente.length, sub: `${docsPend} documentos pendentes`, color: "destructive" },
    { icon: RefreshCw, label: "Renovações no mês", value: renovMes.length, sub: `${fmtBRL(renovPremium)} em prêmios`, color: "chart2" },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
      {cards.map((c, i) => (
        <div key={i} className="bg-card border border-border rounded-xl p-4 shadow-soft hover:shadow-soft-lg hover:border-primary/30 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className={`h-8 w-8 rounded-lg flex items-center justify-center ${colorBg(c.color)}`}>
              <c.icon className="h-4 w-4" />
            </span>
          </div>
          <p className="text-2xl font-heading font-bold leading-tight">{c.value}</p>
          <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider truncate mt-0.5">{c.label}</p>
          <p className="text-[10px] text-muted-foreground truncate mt-0.5">{c.sub}</p>
        </div>
      ))}
    </div>
  );
}

const colorBgMap = {
  primary: "bg-primary/10 text-primary",
  chart2: "bg-chart-2/10 text-chart-2",
  chart3: "bg-chart-3/10 text-chart-3",
  chart4: "bg-chart-4/10 text-chart-4",
  chart5: "bg-chart-5/10 text-chart-5",
  destructive: "bg-destructive/10 text-destructive",
};
const colorBg = (c) => colorBgMap[c] || colorBgMap.primary;