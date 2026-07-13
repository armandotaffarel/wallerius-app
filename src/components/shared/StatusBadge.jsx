import { cn } from "@/lib/utils";

const statusStyles = {
  active: "bg-primary/10 text-primary border-primary/20",
  inactive: "bg-muted text-muted-foreground border-border",
  pending: "bg-chart-3/10 text-chart-3 border-chart-3/20",
  expired: "bg-destructive/10 text-destructive border-destructive/20",
  cancelled: "bg-destructive/10 text-destructive border-destructive/20",
  draft: "bg-muted text-muted-foreground border-border",
  quoted: "bg-secondary/10 text-secondary border-secondary/20",
  closed: "bg-chart-4/10 text-chart-4 border-chart-4/20",
  finalized: "bg-primary/10 text-primary border-primary/20",
  approved: "bg-primary/10 text-primary border-primary/20",
  rejected: "bg-destructive/10 text-destructive border-destructive/20",
  renewed: "bg-primary/10 text-primary border-primary/20",
  lost: "bg-destructive/10 text-destructive border-destructive/20",
  in_progress: "bg-secondary/10 text-secondary border-secondary/20",
  received: "bg-primary/10 text-primary border-primary/20",
  expected: "bg-chart-3/10 text-chart-3 border-chart-3/20",
  overdue: "bg-destructive/10 text-destructive border-destructive/20",
  lead: "bg-chart-3/10 text-chart-3 border-chart-3/20",
  prospect: "bg-secondary/10 text-secondary border-secondary/20",
  negotiation: "bg-chart-4/10 text-chart-4 border-chart-4/20",
  client: "bg-primary/10 text-primary border-primary/20",
  critical: "bg-destructive/10 text-destructive border-destructive/20",
  high: "bg-chart-3/10 text-chart-3 border-chart-3/20",
  medium: "bg-secondary/10 text-secondary border-secondary/20",
  low: "bg-muted text-muted-foreground border-border",
};

const statusLabels = {
  active: "Ativa", inactive: "Inativa", pending: "Pendente",
  expired: "Expirada", cancelled: "Cancelada", draft: "Rascunho",
  quoted: "Cotada", closed: "Fechada", finalized: "Finalizada", approved: "Aprovada", rejected: "Rejeitada",
  renewed: "Renovada", lost: "Perdida", in_progress: "Em Andamento",
  received: "Recebida", expected: "Prevista", overdue: "Atrasada",
  lead: "Lead", prospect: "Prospecto", negotiation: "Negociação",
  client: "Cliente", critical: "Crítica", high: "Alta",
  medium: "Média", low: "Baixa",
};

export default function StatusBadge({ status }) {
  return (
    <span className={cn(
      "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium border",
      statusStyles[status] || "bg-muted text-muted-foreground border-border"
    )}>
      {statusLabels[status] || status}
    </span>
  );
}