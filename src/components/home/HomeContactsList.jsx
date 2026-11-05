import { Link } from "react-router-dom";
import { Building2, ArrowRight } from "lucide-react";
import HomeSectionCard from "./HomeSectionCard";
import { formatDateBR } from "@/lib/homeOverview";

const TAGS = {
  late: "text-chart-3 bg-chart-3/10 border-chart-3/20",
  today: "text-secondary bg-secondary/10 border-secondary/20",
  next: "text-muted-foreground bg-muted border-border",
};

const tagOf = (contact, today) => {
  if (contact.daysLate !== null && contact.daysLate > 0) return { text: `Atrasado · ${contact.daysLate}d`, style: TAGS.late };
  if (contact.due === today) return { text: "Hoje", style: TAGS.today };
  return { text: formatDateBR(contact.due), style: TAGS.next };
};

export default function HomeContactsList({ contacts = [], contactsLate = 0, nameOf, period, today, error }) {
  const visible = contacts.slice(0, 6);

  return (
    <HomeSectionCard
      title="Contatos pendentes"
      subtitle={`Retornos até ${formatDateBR(period.current.end)} · ${contactsLate} em atraso`}
      action={
        <Link to="/crm" className="text-[11px] font-medium text-primary hover:underline whitespace-nowrap">
          Abrir CRM
        </Link>
      }
    >
      {error ? (
        <p className="text-xs text-destructive">Não foi possível carregar os contatos do CRM.</p>
      ) : visible.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhum contato aguardando retorno neste período.</p>
      ) : (
        <>
          <ul className="divide-y divide-border/60">
            {visible.map((c) => {
              const tag = tagOf(c, today);
              return (
                <li key={c.id}>
                  <Link
                    to={`/crm?opportunity=${c.id}`}
                    className="flex items-center gap-3 py-2.5 -mx-2 px-2 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <span className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <Building2 className="h-4 w-4 text-muted-foreground" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate">{c.client_name || "Cliente sem nome"}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {c.next_action || c.notes || c.ramo || "Retorno agendado"}
                        {c.salesperson_email ? ` · ${nameOf(c.salesperson_email, c.salesperson_name)}` : ""}
                      </p>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border whitespace-nowrap ${tag.style}`}>
                      {tag.text}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link
            to="/crm"
            className="mt-auto pt-3 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
          >
            Ver os {contacts.length} contatos
            <ArrowRight className="h-3 w-3" />
          </Link>
        </>
      )}
    </HomeSectionCard>
  );
}