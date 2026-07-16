import { useMemo } from "react";
import { Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { toUtcDate } from "@/lib/dateFormat";

export default function TeamActivityPanel({ items, emailField, nameField, selected, onSelect, userMap = {} }) {
  const groups = useMemo(() => {
    const map = {};
    items.forEach(item => {
      const email = item[emailField];
      if (!email) return;
      if (!map[email]) {
        map[email] = { email, name: userMap[email] || item[nameField] || email, count: 0, lastUpdate: null };
      }
      map[email].count += 1;
      const updated = toUtcDate(item.updated_date || item.created_date);
      if (!map[email].lastUpdate || updated > map[email].lastUpdate) {
        map[email].lastUpdate = updated;
      }
    });
    return Object.values(map).sort((a, b) => (b.lastUpdate || 0) - (a.lastUpdate || 0));
  }, [items, emailField, nameField, userMap]);

  if (groups.length === 0) return null;

  return (
    <div className="bg-card border border-border rounded-xl p-3">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
          <Users className="h-3.5 w-3.5 text-primary" /> Atividade por Vendedor
        </div>
        {selected && (
          <button onClick={() => onSelect(null)} className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
            <X className="h-3 w-3" /> Limpar filtro
          </button>
        )}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {groups.map(g => {
          const daysSince = g.lastUpdate ? Math.max(0, Math.floor((Date.now() - g.lastUpdate.getTime()) / (24 * 60 * 60 * 1000))) : null;
          const isStale = daysSince !== null && daysSince >= 7;
          const isWarning = daysSince !== null && daysSince >= 3 && daysSince < 7;
          const isActive = selected === g.email;
          return (
            <button
              key={g.email}
              onClick={() => onSelect(isActive ? null : g.email)}
              className={cn(
                "shrink-0 text-left px-3 py-2 rounded-lg border transition-colors min-w-[150px]",
                isActive ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/30"
              )}
            >
              <p className="text-xs font-semibold text-foreground truncate">{g.name}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{g.count} registro(s)</p>
              <p className={cn(
                "text-[10px] mt-1 font-medium",
                isStale ? "text-destructive" : isWarning ? "text-chart-3" : "text-secondary"
              )}>
                {daysSince === null ? "Sem atualização" : daysSince === 0 ? "Atualizado hoje" : `${daysSince} dia(s) sem atualizar`}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}