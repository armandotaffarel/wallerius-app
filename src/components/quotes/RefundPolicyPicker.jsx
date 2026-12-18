import { useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

const fmtBRL = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDate = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "—");

// Etapa 1 do endosso de restituição: escolher a apólice da carteira
// (apólices formais + fechamentos efetivados, que viram apólice no sistema).
export default function RefundPolicyPicker({ policies, loading, onSelect }) {
  const [search, setSearch] = useState("");
  const term = search.trim().toLowerCase();

  const list = (policies || []).filter((p) => {
    if (!term) return true;
    return (
      (p.policy_number || "").toLowerCase().includes(term) ||
      (p.client_name || "").toLowerCase().includes(term) ||
      (p.insurer || "").toLowerCase().includes(term) ||
      (p.insurance_line || "").toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          autoFocus
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por apólice, cliente, seguradora ou ramo..."
          className="pl-9 bg-muted/50"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-10"><div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : list.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Nenhuma apólice encontrada.</p>
      ) : (
        <div className="max-h-[46vh] overflow-y-auto divide-y divide-border rounded-md border border-border">
          {list.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelect(p)}
              className="w-full text-left px-3 py-2.5 hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-medium text-foreground">{p.policy_number || "—"}</span>
                <span className="text-xs font-medium text-foreground tabular-nums">{fmtBRL(p.premium || p.net_premium)}</span>
              </div>
              <div className="text-xs text-muted-foreground truncate">{p.client_name || "Cliente não informado"}</div>
              <div className="text-[11px] text-muted-foreground">
                {[p.insurance_line, p.insurer].filter(Boolean).join(" · ") || "—"} · vigência {fmtDate(p.start_date)} a {fmtDate(p.end_date)}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}