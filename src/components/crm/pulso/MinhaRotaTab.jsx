import CrmRotaDia from "@/components/crm/CrmRotaDia";
import { Route as RouteIcon } from "lucide-react";

// 04 — Minha rota. Reaproveita a Rota do dia (compromissos do dia por horário).
export default function MinhaRotaTab({ tasks, onAgendar, onBackToOverview }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-indigo-100 text-indigo-700 text-xs font-semibold px-2 py-0.5 mb-1">04</span>
          <h2 className="font-heading text-xl font-bold text-foreground">Rota de visitas</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Prepare o deslocamento e confirme o acesso a cada propriedade.</p>
        </div>
        <button onClick={onBackToOverview} className="text-sm text-primary hover:underline shrink-0">Visão geral ↗</button>
      </div>
      <div className="rounded-xl border border-border bg-card p-5 shadow-soft space-y-4">
        <div>
          <h3 className="font-heading font-semibold text-foreground">Rota do dia</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Visitas agendadas em ordem de horário. Confirme o endereço antes de sair.</p>
        </div>
        <CrmRotaDia tasks={tasks} />
        <div className="flex justify-center">
          <button onClick={onAgendar} className="inline-flex items-center rounded-md border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted/40">+ Agendar visita</button>
        </div>
      </div>
    </div>
  );
}