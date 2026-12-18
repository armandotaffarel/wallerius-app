import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { PERIOD_PRESETS } from "@/lib/periodPresets";
import { getUserDisplayName } from "@/lib/userDisplay";
import { cn } from "@/lib/utils";

// Barra única de filtros da tela de Cotações: abas de status à esquerda
// (ativo = pílula sólida azul, inativo = texto cinza com divisores verticais)
// e, à direita, separados por um divisor, o seletor de corretor e o seletor
// de período (dropdown compacto). Quando a aba "Cotações Solicitadas" está
// ativa, o escopo (corretor + período) é omitido — a fila não usa esses filtros.
const STATUS_TABS = [
  { key: null, label: "Todas" },
  { key: "solicitadas", label: "Cotações Solicitadas" },
  { key: "negociacao", label: "Em Negociação" },
  { key: "pendentes", label: "Pendentes" },
  { key: "fechadas", label: "Cotações Fechadas" },
  { key: "endossos", label: "Endossos" },
  { key: "finalizadas", label: "Finalizadas" },
];

export default function QuotesFilterBar({
  quickFilter,
  setQuickFilter,
  vendedorEmail,
  setVendedorEmail,
  vendedores,
  periodKey,
  setPeriodKey,
  customRange,
  setCustomRange,
  origemFilter = "todos",
  setOrigemFilter,
  showScope = true,
  isOperator = false,
  solicitadasCount = 0,
}) {
  // A aba "Cotações Solicitadas" (fila de atribuição) é restrita a
  // operadores/Master — vendedores não acessam a fila de cotação.
  const tabs = STATUS_TABS.filter((t) => t.key !== "solicitadas" || isOperator);
  return (
    <div className="flex items-center rounded-lg border border-border bg-card overflow-hidden">
      {/* Abas de status (esquerda) */}
      <div className="flex items-center">
        {tabs.map((t, i) => {
          const active = quickFilter === t.key;
          const prevActive = i > 0 && quickFilter === tabs[i - 1].key;
          return (
            <div key={t.key ?? "todas"} className="flex items-center">
              {i > 0 && !prevActive && !active && <div className="h-5 w-px bg-border/70" />}
              <button
                onClick={() => setQuickFilter(t.key)}
                className={cn(
                  "h-9 px-3.5 text-xs font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-primary text-primary-foreground rounded-md mx-1"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                )}
              >
                {t.label}
                {t.key === "solicitadas" && solicitadasCount > 0 && (
                  <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full bg-destructive text-destructive-foreground animate-alert-blink align-middle">
                    {solicitadasCount}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Divisor + escopo (direita) */}
      {showScope && (
        <>
          <div className="h-6 w-px bg-border mx-2" />
          <div className="flex items-center gap-2 ml-auto py-1.5 pr-2">
            <Select value={vendedorEmail || "all"} onValueChange={(v) => setVendedorEmail(v === "all" ? "" : v)}>
              <SelectTrigger className="h-8 w-48 text-xs bg-muted/40 border-0 shadow-none">
                <SelectValue placeholder="Todos os corretores" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os corretores</SelectItem>
                {vendedores.map((v) => (
                  <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={origemFilter} onValueChange={(v) => setOrigemFilter?.(v)}>
              <SelectTrigger className="h-8 w-36 text-xs bg-muted/40 border-0 shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os tipos</SelectItem>
                <SelectItem value="novos">Seguros Novos</SelectItem>
                <SelectItem value="renovacoes">Renovações</SelectItem>
              </SelectContent>
            </Select>
            <Select value={periodKey} onValueChange={(v) => setPeriodKey(v)}>
              <SelectTrigger className="h-8 w-36 text-xs bg-muted/40 border-0 shadow-none">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_PRESETS.map((p) => (
                  <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {periodKey === "custom" && (
              <div className="flex items-center gap-1.5">
                <Input
                  type="date"
                  value={customRange?.start || ""}
                  onChange={(e) => setCustomRange({ ...customRange, start: e.target.value })}
                  className="h-8 w-36 text-xs bg-muted/40 border-0"
                />
                <span className="text-xs text-muted-foreground">até</span>
                <Input
                  type="date"
                  value={customRange?.end || ""}
                  onChange={(e) => setCustomRange({ ...customRange, end: e.target.value })}
                  className="h-8 w-36 text-xs bg-muted/40 border-0"
                />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}