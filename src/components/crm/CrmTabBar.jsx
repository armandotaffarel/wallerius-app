import { Eye } from "lucide-react";
import { Link } from "react-router-dom";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

// Barra de abas do CRM no mesmo padrão visual da barra de filtros das Cotações:
// container branco arredondado com borda fina, abas à esquerda (ativo = pílula
// sólida azul, inativo = texto cinza com divisores verticais) e, à direita,
// separadas por um divisor, o seletor "Ver como vendedor".
const CRM_TABS = [
  { key: "registros", label: "Todos os registros" },
  { key: "agenda", label: "Minha agenda" },
  { key: "vencimentos", label: "Vencimentos" },
  { key: "tarefas", label: "Tarefas" },
  { key: "avisos", label: "Avisos" },
  { key: "exclusoes", label: "Exclusões", masterOnly: true },
];

export default function CrmTabBar({
  activeTab,
  setActiveTab,
  isMaster,
  canViewAll,
  viewAsVendedor,
  setViewAsVendedor,
  vendedorOptions,
}) {
  const tabs = CRM_TABS.filter((t) => !t.masterOnly || isMaster);

  return (
    <div className="flex flex-wrap items-center gap-y-3 border-b border-border pb-3">
      {/* Operação permanece dentro do CRM. */}
      <div className="flex flex-wrap items-center gap-1">
        {tabs.map((t, i) => {
          const active = activeTab === t.key;
          const prevActive = i > 0 && activeTab === tabs[i - 1].key;
          return (
            <div key={t.key} className="flex items-center">
              {i > 0 && !prevActive && !active && <div className="h-5 w-px bg-border/70" />}
              <button
                onClick={() => setActiveTab(t.key)}
                className={cn(
                  "h-9 px-3.5 text-xs font-medium transition-colors whitespace-nowrap",
                  active
                    ? "bg-primary text-primary-foreground rounded-md mx-1"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                )}
              >
                {t.label}
              </button>
            </div>
          );
        })}
      </div>

      {isMaster && <Link to="/crm/dashboard" className="ml-auto rounded-lg border border-primary/30 bg-primary/5 text-primary px-4 py-2 text-sm font-medium">Dashboard</Link>}
      {/* Divisor + seletor "Ver como" (direita) — master ou operador com vendedores */}
      {canViewAll && vendedorOptions.length > 0 && (
        <>
          <div className="h-6 w-px bg-border mx-2" />
          <div className="flex items-center ml-auto py-1.5 pr-2">
            <Select
              value={viewAsVendedor || "equipe"}
              onValueChange={(v) => setViewAsVendedor(v === "equipe" ? null : v)}
            >
              <SelectTrigger aria-label="Visão do CRM" className="h-8 w-52 text-xs bg-muted/40 border-0 shadow-none">
                <span className="inline-flex items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5 text-muted-foreground" />
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="equipe">Visão Master (equipe)</SelectItem>
                {vendedorOptions.map((s) => (
                  <SelectItem key={s.email} value={s.email}>
                    Ver como {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </>
      )}
    </div>
  );
}