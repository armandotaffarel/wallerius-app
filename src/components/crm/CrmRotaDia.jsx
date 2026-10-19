import { MapPin, Clock } from "lucide-react";
import { crmToday } from "@/lib/crmWorkspace";

// Rota do dia — compromissos do dia ordenados por horário. O sistema ainda não
// modela "tipo de atividade" (presencial/ligação) nem endereço de visita, então
// esta seção apresenta os compromissos agendados para hoje sem prometer rota
// otimizada, cálculo de distância ou tempo de viagem.
export default function CrmRotaDia({ tasks }) {
  const hoje = crmToday();
  const itens = (tasks || [])
    .filter((t) => (t.due_date || "").slice(0, 10) === hoje && !t.completed)
    .sort((a, b) => (a.due_date || "").localeCompare(b.due_date || ""));

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="font-heading font-semibold text-sm flex items-center gap-2">
          <MapPin className="h-4 w-4 text-primary" /> Rota do dia — compromissos
        </h2>
        <span className="text-xs text-muted-foreground">{itens.length} agendados</span>
      </div>
      {itens.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">Nenhum compromisso agendado para hoje.</p>
      ) : (
        <ol className="space-y-2">
          {itens.map((t, i) => (
            <li key={t.id} className="flex items-start gap-3 rounded-lg border border-border/60 p-3">
              <span className="flex items-center justify-center h-7 w-7 rounded-full bg-primary/10 text-primary text-xs font-semibold shrink-0">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-sm">{t.title || "Compromisso sem título"}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t.client_name || "Cliente não informado"}{t.assignee_name ? ` · ${t.assignee_name}` : ""}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground shrink-0">
                <Clock className="h-3.5 w-3.5" />{t.due_date?.slice(11, 16) || "horário livre"}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-[11px] text-muted-foreground mt-3">
        Ordenação por horário. Otimização automática de rota, distância e tempo de viagem não estão implementados.
      </p>
    </div>
  );
}