import { cn } from "@/lib/utils";

// Moldura padrão dos blocos da tela inicial (gráfico, tabela e listas).
export default function HomeSectionCard({ title, subtitle, action, children, className }) {
  return (
    <section className={cn("bg-card border border-border rounded-xl shadow-soft flex flex-col", className)}>
      <header className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h2 className="text-sm font-heading font-semibold text-foreground tracking-tight truncate">{title}</h2>
          {subtitle && <p className="text-[11px] text-muted-foreground mt-1">{subtitle}</p>}
        </div>
        {action}
      </header>
      <div className="p-4 flex-1 flex flex-col min-h-0">{children}</div>
    </section>
  );
}