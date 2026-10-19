import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

// Seção recolhível da página única do CRM. Monta os filhos apenas quando aberta,
// para que as visões operacionais mais pesadas (Tarefas, Avisos, Desempenho...)
// não carreguem seus dados antes de o usuário expandi-las.
export default function CrmCollapsible({ title, description, icon: Icon, defaultOpen = false, children, id }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section id={id} className="rounded-xl border border-border bg-card overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 p-4 text-left hover:bg-muted/30 transition-colors"
      >
        {Icon && <Icon className="h-5 w-5 text-primary shrink-0" />}
        <div className="flex-1 min-w-0">
          <h2 className="font-heading font-semibold text-sm">{title}</h2>
          {description && <p className="text-xs text-muted-foreground mt-0.5 truncate">{description}</p>}
        </div>
        {open ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
      </button>
      {open && <div className="px-4 pb-4 pt-3 border-t border-border/60">{children}</div>}
    </section>
  );
}