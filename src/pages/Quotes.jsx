import { useState, useEffect } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { Plus, Search, Hash } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/shared/StatusBadge";

export default function Quotes() {
  const { user, userRole } = useOutletContext();
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const isInternalTeam = ["master", "admin_revenda", "backoffice"].includes(userRole);

  const load = async () => {
    setLoading(true);
    let data = await base44.entities.Quote.list("-created_date", 300);
    if (!isInternalTeam) data = data.filter((q) => q.salesperson_email === user?.email);
    setQuotes(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  const handleCreate = async () => {
    setCreating(true);
    const res = await base44.functions.invoke("quoteProcessAction", { action: "create", type: "A definir" });
    setCreating(false);
    if (res.data?.quote) navigate(`/quote-process?id=${res.data.quote.id}`);
  };

  const term = search.trim().toLowerCase();
  const numericTerm = term.replace("#", "");
  const filtered = quotes.filter((q) => {
    if (!term) return true;
    return (
      q.process_number?.includes(numericTerm) ||
      q.process_number === numericTerm.padStart(7, "0") ||
      q.client_name?.toLowerCase().includes(term) ||
      q.client_cpf_cnpj?.toLowerCase().includes(term) ||
      q.salesperson_email?.toLowerCase().includes(term) ||
      q.reseller_id?.toLowerCase().includes(term) ||
      q.operator_email?.toLowerCase().includes(term) ||
      q.type?.toLowerCase().includes(term) ||
      q.insurer?.toLowerCase().includes(term) ||
      q.status?.toLowerCase().includes(term)
    );
  });

  const fmt = (v) => (v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "-");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Cotações</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} processos</p>
        </div>
        <Button onClick={handleCreate} disabled={creating} className="bg-primary text-primary-foreground">
          <Plus className="h-4 w-4 mr-2" /> {creating ? "Criando..." : "Nova Cotação"}
        </Button>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Pesquisar processo (número, cliente, CPF/CNPJ, vendedor, ramo...)" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Processo", "Cliente", "Ramo", "Vendedor", "Operador", "Status", "Atualizado", ""].map((h) => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => (
                  <tr key={q.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3"><div className="flex items-center gap-1.5 text-sm font-semibold"><Hash className="h-3.5 w-3.5 text-primary/60" />{q.process_number || "-"}</div></td>
                    <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.type}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.salesperson_email || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.operator_email || "-"}</td>
                    <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.updated_date ? new Date(q.updated_date).toLocaleDateString("pt-BR") : "-"}</td>
                    <td className="px-4 py-3">
                      <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => navigate(`/quote-process?id=${q.id}`)}>Abrir processo</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && <div className="py-12 text-center text-sm text-muted-foreground">Nenhum processo encontrado</div>}
        </div>
      )}
    </div>
  );
}