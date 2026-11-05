import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RefreshCw } from "lucide-react";
import { getUserDisplayName } from "@/lib/userDisplay";
import { monthOptions } from "@/lib/homeOverview";

// Filtros da tela inicial: mês de referência, vendedor (quando o perfil enxerga
// a produção de outras pessoas) e recarga manual dos indicadores.
export default function HomeFilters({
  monthKey,
  onMonthChange,
  seller,
  onSellerChange,
  sellers = [],
  canFilterSeller,
  onReload,
  loading,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={monthKey} onValueChange={onMonthChange}>
        <SelectTrigger className="h-9 w-[180px] bg-card text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {monthOptions().map((m) => (
            <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>

      {canFilterSeller && (
        <Select value={seller} onValueChange={onSellerChange}>
          <SelectTrigger className="h-9 w-[190px] bg-card text-xs">
            <SelectValue placeholder="Todos os vendedores" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os vendedores</SelectItem>
            {sellers.map((s) => (
              <SelectItem key={s.email} value={s.email}>{getUserDisplayName(s)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <Button variant="outline" size="sm" className="h-9 text-xs" onClick={onReload} disabled={loading}>
        <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
        Atualizar
      </Button>
    </div>
  );
}