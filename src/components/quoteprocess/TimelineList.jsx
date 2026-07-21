import { History } from "lucide-react";
import { formatDateTimeBR } from "@/lib/dateFormat";

export default function TimelineList({ events }) {
  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <History className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-heading font-semibold">Timeline do Processo</h3>
      </div>
      <div className="space-y-3 max-h-96 overflow-y-auto">
        {(!events || events.length === 0) && <p className="text-xs text-muted-foreground">Nenhum evento registrado ainda.</p>}
        {events?.map((e) => (
          <div key={e.id} className="border-l-2 border-primary/30 pl-3 text-xs">
            <p className="text-foreground font-medium">{e.description}</p>
            <p className="text-muted-foreground">{e.user_name || e.user_email} • {formatDateTimeBR(e.created_date)}</p>
          </div>
        ))}
      </div>
    </div>
  );
}