import React from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

export default function SalesCentralFilters({
  periodLabel,
  vendedorFilter,
  setVendedorFilter,
  vendedores,
  regiaoFilter,
  setRegiaoFilter,
  regioes,
  search,
  setSearch,
  rightSlot,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search className="h-4 w-4 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
        <Input
          value={search || ""}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente, oportunidade ou vendedor..."
          className="pl-8 h-9 w-64 bg-card"
        />
      </div>
      <select
        value={vendedorFilter || "todos"}
        onChange={(e) => setVendedorFilter(e.target.value)}
        className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
      >
        <option value="todos">Todos os vendedores</option>
        {vendedores.map((v) => (
          <option key={v.email} value={v.email}>
            {v.nickname || v.full_name || v.email}
          </option>
        ))}
      </select>
      <select
        value={regiaoFilter || "todas"}
        onChange={(e) => setRegiaoFilter(e.target.value)}
        className="h-9 rounded-md border border-input bg-card px-3 text-sm text-foreground"
      >
        <option value="todas">Todas as regiões</option>
        {regioes.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <div className="text-sm text-muted-foreground px-2 hidden md:block">{periodLabel}</div>
      {rightSlot && <div className="ml-auto">{rightSlot}</div>}
    </div>
  );
}