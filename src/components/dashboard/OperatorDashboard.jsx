import { Link } from "react-router-dom";
import { Inbox, ClipboardCheck, Send, Hash } from "lucide-react";
import StatusBadge from "@/components/shared/StatusBadge";

function StatCard({ icon: Icon, label, value, color = "primary" }) {
  const colors = { primary: "text-primary bg-primary/10", secondary: "text-secondary bg-secondary/10", chart3: "text-chart-3 bg-chart-3/10" };
  return (
    <div className="bg-card border border-border rounded-xl p-5 flex items-center gap-4">
      <div className={`h-11 w-11 rounded-xl flex items-center justify-center ${colors[color]}`}>
        {Icon && <Icon className="h-5 w-5" />}
      </div>
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-xl font-heading font-bold text-foreground">{value}</p>
      </div>
    </div>
  );
}

export default function OperatorDashboard({ data, user }) {
  const quotes = data.quotes || [];
  const disponiveis = quotes.filter((q) => q.status === "aguardando_atribuicao" && !q.operator_email);
  const minhas = quotes.filter((q) => q.operator_email === user?.email && ["atribuida_operador", "em_cotacao", "pendencia_informacoes", "revisao_solicitada"].includes(q.status));
  const enviadas = quotes.filter((q) => q.operator_email === user?.email && ["enviada_vendedor", "proposta_apresentada", "em_negociacao", "negociacao_fechada", "dados_fechamento_pendente"].includes(q.status));

  const recent = [...disponiveis, ...minhas].slice(0, 8);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">
          Olá, {user?.full_name?.split(" ")[0] || "Operador"} 👋
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Cotações solicitadas aguardando sua ação</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={Inbox} label="Disponíveis para Atribuição" value={disponiveis.length} color="primary" />
        <StatCard icon={ClipboardCheck} label="Atribuídas a Mim" value={minhas.length} color="chart3" />
        <StatCard icon={Send} label="Enviadas ao Vendedor" value={enviadas.length} color="secondary" />
      </div>

      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
          <h3 className="text-sm font-semibold text-foreground">Cotações Solicitadas Recentes</h3>
          <Link to="/quote-requests" className="text-xs text-primary hover:underline">Ver fila completa</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {["Processo", "Cliente", "Ramo", "Vendedor", "Status"].map((h) => (
                  <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-2.5">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recent.map((q) => (
                <tr key={q.id} className="border-b border-border/50 hover:bg-muted/20">
                  <td className="px-4 py-2.5"><Link to={`/quote-process?id=${q.id}`} className="flex items-center gap-1.5 text-sm font-semibold hover:text-primary"><Hash className="h-3.5 w-3.5 text-primary/60" />{q.process_number}</Link></td>
                  <td className="px-4 py-2.5 text-sm text-foreground">{q.client_name || "-"}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{q.type}</td>
                  <td className="px-4 py-2.5 text-xs text-muted-foreground">{q.salesperson_name || q.salesperson_email || "-"}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={q.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {recent.length === 0 && <div className="py-10 text-center text-sm text-muted-foreground">Nenhuma cotação solicitada no momento</div>}
      </div>
    </div>
  );
}