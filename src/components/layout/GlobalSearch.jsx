import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Search, User, FileText, ClipboardList, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";

export default function GlobalSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState({ clients: [], policies: [], quotes: [] });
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
      setResults({ clients: [], policies: [], quotes: [] });
      return;
    }
    setLoading(true);
    const timeout = setTimeout(async () => {
      const [clients, policies, quotes] = await Promise.all([
        base44.entities.Client.list("-created_date", 200),
        base44.entities.Policy.list("-created_date", 200),
        base44.entities.Quote.list("-created_date", 200),
      ]);
      setResults({
        clients: (clients || []).filter(c => c.name?.toLowerCase().includes(term) || c.cpf_cnpj?.includes(query.trim())).slice(0, 6),
        policies: (policies || []).filter(p => p.policy_number?.toLowerCase().includes(term) || p.client_name?.toLowerCase().includes(term)).slice(0, 6),
        quotes: (quotes || []).filter(q => q.process_number?.toLowerCase().includes(term) || q.client_name?.toLowerCase().includes(term)).slice(0, 6),
      });
      setLoading(false);
    }, 300);
    return () => clearTimeout(timeout);
  }, [query]);

  const goToClient = (client) => {
    setOpen(false);
    setQuery("");
    navigate(`/clientes?search=${encodeURIComponent(client.name || client.cpf_cnpj || "")}`);
  };

  const goToPolicy = (policy) => {
    setOpen(false);
    setQuery("");
    navigate(`/apolices?search=${encodeURIComponent(policy.policy_number || "")}`);
  };

  const goToQuote = (quote) => {
    setOpen(false);
    setQuery("");
    navigate(`/processo-cotacao?id=${encodeURIComponent(quote.id)}`);
  };

  const hasResults = results.clients.length > 0 || results.policies.length > 0 || results.quotes.length > 0;

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        placeholder="Buscar cliente, apólice ou cotação (nome ou nº processo)..."
        className="pl-10 bg-card border border-border rounded-full h-10 text-sm focus-visible:ring-2 focus-visible:ring-primary/40"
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
              {results.quotes.length > 0 && (
                <div className="p-2 border-t border-border">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-2 mb-1">Cotações</p>
                  {results.quotes.map(q => (
                    <button
                      key={q.id}
                      onClick={() => goToQuote(q)}
                      className="w-full flex items-center gap-2 px-2 py-2 rounded-md hover:bg-accent text-left"
                    >
                      <ClipboardList className="h-3.5 w-3.5 text-chart-4 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-foreground truncate">{q.process_number || q.client_name || q.id}</p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {q.process_number && q.client_name ? `${q.client_name}` : q.type || ""}
                        </p>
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