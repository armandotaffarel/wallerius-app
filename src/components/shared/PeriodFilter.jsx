import { PERIOD_PRESETS } from "@/lib/periodPresets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// Filtro reutilizável de período (Hoje, Esta semana, Semana passada, Este mês, Mês passado, Personalizado).
export default function PeriodFilter({ value, onChange, customRange, onCustomRangeChange }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {PERIOD_PRESETS.map((p) => (
        <Button
          key={p.key}
          size="sm"
          variant={value === p.key ? "default" : "outline"}
          className={value === p.key ? "bg-primary text-primary-foreground h-7 px-3 text-xs" : "h-7 px-3 text-xs"}
          onClick={() => onChange(p.key)}
        >
          {p.label}
        </Button>
      ))}
      {value === "custom" && (
        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            value={customRange?.start || ""}
            onChange={(e) => onCustomRangeChange({ ...customRange, start: e.target.value })}
            className="h-7 w-36 text-xs bg-muted/50"
          />
          <span className="text-xs text-muted-foreground">até</span>
          <Input
            type="date"
            value={customRange?.end || ""}
            onChange={(e) => onCustomRangeChange({ ...customRange, end: e.target.value })}
            className="h-7 w-36 text-xs bg-muted/50"
          />
        </div>
      )}
    </div>
  );
}