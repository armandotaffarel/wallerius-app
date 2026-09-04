import React from "react";
import { cn } from "@/lib/utils";

const STATUS_STYLES = {
  acima_meta: { label: "Acima da meta", cls: "bg-secondary/15 text-secondary" },
  no_ritmo: { label: "No ritmo", cls: "bg-secondary/15 text-secondary" },
  atencao: { label: "Atenção", cls: "bg-chart-3/15 text-chart-3" },
  abaixo_ritmo: { label: "Abaixo do ritmo", cls: "bg-destructive/15 text-destructive" },
  sem_atividade: { label: "Sem atividade", cls: "bg-muted text-muted-foreground" },
  ativa: { label: "Ativa", cls: "bg-secondary/15 text-secondary" },
  acompanhar: { label: "Acompanhar", cls: "bg-chart-3/15 text-chart-3" },
  superada: { label: "Superada", cls: "bg-secondary/15 text-secondary" },
};

export default function StatusPill({ status }) {
  const s = STATUS_STYLES[status] || { label: status, cls: "bg-muted text-muted-foreground" };
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap", s.cls)}>
      {s.label}
    </span>
  );
}

export const statusLabel = (status) => (STATUS_STYLES[status] || { label: status }).label;