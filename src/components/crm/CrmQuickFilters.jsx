import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Barra de filtros rápidos no topo do CRM: busca instantânea por nome do
// cliente, item ou responsável + filtro de responsável (vendedor). Aplica-se
// a todas as abas — cada uma consome `search` e `responsibleFilter`.
export default function CrmQuickFilters({
  search,
  setSearch,
  responsibleFilter,
  setResponsibleFilter,
  vendedorOptions,
  isMaster,
}) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <div className="relative flex-1 min-w-[200px] max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por cliente, item ou responsável..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9 bg-card"
        />
      </div>
      {isMaster && vendedorOptions.length > 0 && (
        <Select
          value={responsibleFilter || "all"}
          onValueChange={(v) => setResponsibleFilter(v === "all" ? null : v)}
        >
          <SelectTrigger aria-label="Filtrar por responsável" className="w-56 bg-card shrink-0">
            <SelectValue placeholder="Todos os responsáveis" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os responsáveis</SelectItem>
            {vendedorOptions.map((v) => (
              <SelectItem key={v.email} value={v.email}>
                {v.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}