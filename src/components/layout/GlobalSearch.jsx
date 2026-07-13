import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Search, User, FileText, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

export default function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState({ clients: [], policies: [] });
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const term = query.trim().toLowerCase();
    if (term.length < 2) {
      setResults({ clients: [], policies: [] });
      return;
    }
    setLoading(true);
    const timeout = setTimeout(async () => {
      const [clients, policies] = await Promise.all([
        base44.entities.Client.list("-created_date", 200),
        base44.entities.Policy.list("-created_date", 200),
      ]);
      setResults({
        clients: clients.filter(c => c.name?.toLowerCase().includes(term) || c.cpf_cnpj?.includes(query.trim())).slice(0, 6),
        policies: policies.filter(p => p.policy_number?.toLowerCase().includes(term)).slice(0, 6),
      });
      setLoading(false);
    }, 300);
    return () => clearTimeout(timeout);
  }, [query]);

  const goToClient = (client) => {
    setOpen(false);
    setQuery("");
    navigate(`/clients?search=${encodeURIComponent(client.name || client.cpf_cnpj || "")}`);
  };

  const goToPolicy = (policy) => {
    setOpen(false);
    setQuery("");
    navigate(`/policies?search=${encodeURIComponent(policy.policy_number || "")}`);
  };

  const hasResults = results.clients.length > 0 || results.policies.length > 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-sm">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder="Buscar cliente, CPF/CNPJ ou nº apólice..."
        className="pl-9 bg-muted/50 h-9"
      />

      {open && query.trim().length >= 2 && (
        <div className="absolute top-full mt-1 left-0 w-full bg-popover border border-border rounded-lg shadow-lg z-50 max-h-80 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          ) : !hasResults ? (
            <p className="text-xs text-muted-foreground text-center py-6">Nenhum resultado encontrado</p>
          ) : (
            <>
              {results.clients.length > 0 && (
                <div className="p-2">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-2 mb-1">Clientes</p>
                  {results.clients.map(c => (
                    <button
                      key={c.id}
                      onClick={() => goToClient(c)}
                      className="w-full flex items-center gap-2 px-2 py-2 rounded-md hover:bg-accent text-left"
                    >
                      <User className="h-3.5 w-3.5 text-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground truncate">{c.name}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{c.cpf_cnpj}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {results.policies.length > 0 && (
                <div className="p-2 border-t border-border">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-2 mb-1">Apólices</p>
                  {results.policies.map(p => (
                    <button
                      key={p.id}
                      onClick={() => goToPolicy(p)}
                      className="w-full flex items-center gap-2 px-2 py-2 rounded-md hover:bg-accent text-left"
                    >
                      <FileText className="h-3.5 w-3.5 text-secondary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground truncate">{p.policy_number}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{p.client_name}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}