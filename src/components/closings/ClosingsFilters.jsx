import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ClosingsFilters({ search, onSearch, salespeople, salespersonFilter, onSalespersonFilter, insurers, insurerFilter, onInsurerFilter, prepostos, prepostoFilter, onPrepostoFilter }) {
  return (
    <div className="flex flex-col sm:flex-row gap-3">
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar cliente ou nº processo..." value={search} onChange={(e) => onSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>
      <Select value={salespersonFilter} onValueChange={onSalespersonFilter}>
        <SelectTrigger className="w-full sm:w-52 bg-muted/50"><SelectValue placeholder="Vendedor" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os vendedores</SelectItem>
          {salespeople.map((s) => (
            <SelectItem key={s} value={s}>{s}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={insurerFilter} onValueChange={onInsurerFilter}>
        <SelectTrigger className="w-full sm:w-52 bg-muted/50"><SelectValue placeholder="Seguradora" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas as seguradoras</SelectItem>
          {insurers.map((s) => (
            <SelectItem key={s} value={s}>{s}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={prepostoFilter} onValueChange={onPrepostoFilter}>
        <SelectTrigger className="w-full sm:w-52 bg-muted/50"><SelectValue placeholder="Preposto" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os prepostos</SelectItem>
          {prepostos.map((s) => (
            <SelectItem key={s} value={s}>{s}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}