import { MessageCircle } from "lucide-react";
import { formatDateBR } from "@/lib/revendaHomeMetrics";

const sellerName = (contact, sellerNames) =>
  sellerNames[contact.salesperson_email] || contact.salesperson_name || "Sem responsável";

// Contatos pendentes do CRM: retornos agendados ainda não realizados.
export default function RevendaCrmPendentes({ contacts = [], sellerNames = {} }) {
  const due = contacts.filter((c) => c.daysLate >= 0);

  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-soft h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4 text-chart-3" />
          <h3 className="text-sm font-heading font-semibold text-foreground">Contatos pendentes</h3>
        </div>
        <span className="text-[11px] font-semibold text-chart-3 bg-chart-3/10 rounded-full px-2 py-0.5">
          {due.length} em aberto
        </span>
      </div>

      {contacts.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhum contato pendente no CRM</p>
      ) : (
        <ul className="space-y-2">
          {contacts.slice(0, 6).map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 rounded-lg border border-border/60 px-3 py-2 hover:bg-muted/20 transition-colors">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{c.client_name || "Cliente sem nome"}</p>
                <p className="text-[11px] text-muted-foreground truncate">{sellerName(c, sellerNames)}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] text-muted-foreground">{formatDateBR(c.due)}</p>
                {c.daysLate > 0 && (
                  <p className="text-[10px] font-semibold text-destructive">{c.daysLate}d em atraso</p>
                )}
                {c.daysLate === 0 && <p className="text-[10px] font-semibold text-chart-3">hoje</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}