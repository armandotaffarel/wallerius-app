import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { UserCheck, Search, TrendingUp, FileText, Calculator } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";

const mockSalespeople = [
  { id: "s1", full_name: "Carlos Mendes", email: "carlos@wallerius.com", role: "salesperson", reseller: "Agro Sul Seguros - PR", policies: 47, quotes: 12, conversion: "68%", production: "R$ 185.000" },
  { id: "s2", full_name: "Ana Paula Costa", email: "ana@wallerius.com", role: "salesperson", reseller: "Cerrado Prime - GO", policies: 38, quotes: 8, conversion: "72%", production: "R$ 156.000" },
  { id: "s3", full_name: "Ricardo Oliveira", email: "ricardo@wallerius.com", role: "salesperson", reseller: "Pampa Seguros - RS", policies: 52, quotes: 15, conversion: "58%", production: "R$ 210.000" },
  { id: "s4", full_name: "Fernanda Lima", email: "fernanda@wallerius.com", role: "salesperson", reseller: "Mato Verde Corretora - MT", policies: 29, quotes: 6, conversion: "75%", production: "R$ 98.000" },
  { id: "s5", full_name: "José Augusto Silva", email: "jose@wallerius.com", role: "salesperson", reseller: "Triângulo Agro - MG", policies: 41, quotes: 10, conversion: "64%", production: "R$ 142.000" },
];

export default function Salespeople() {
  const [salespeople, setSalespeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const load = async () => {
      const users = await base44.entities.User.list("-created_date", 100);
      const sp = users.filter((u) => u.role === "salesperson");
      setSalespeople(sp.length > 0 ? sp : mockSalespeople);
      setLoading(false);
    };
    load();
  }, []);

  const filtered = salespeople.filter((s) =>
    !search || s.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    s.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Vendedores" subtitle={`${filtered.length} vendedores`} />

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar vendedor..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <div key={s.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all group">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-10 w-10 rounded-full bg-secondary/10 flex items-center justify-center group-hover:bg-secondary/20 transition-colors">
                  <UserCheck className="h-5 w-5 text-secondary" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{s.full_name}</h3>
                  <p className="text-[11px] text-muted-foreground">{s.email}</p>
                </div>
              </div>
              {s.reseller && (
                <p className="text-xs text-muted-foreground mb-3">Revenda: {s.reseller}</p>
              )}
              <div className="grid grid-cols-3 gap-2 border-t border-border pt-3">
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <FileText className="h-3 w-3 text-primary/60" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">{s.policies || 0}</p>
                  <p className="text-[10px] text-muted-foreground">Apólices</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <Calculator className="h-3 w-3 text-secondary/60" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">{s.quotes || 0}</p>
                  <p className="text-[10px] text-muted-foreground">Cotações</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 mb-0.5">
                    <TrendingUp className="h-3 w-3 text-chart-3/60" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">{s.conversion || "0%"}</p>
                  <p className="text-[10px] text-muted-foreground">Conversão</p>
                </div>
              </div>
              {s.production && (
                <div className="mt-3 text-center bg-primary/5 rounded-lg py-2">
                  <p className="text-xs text-muted-foreground">Produção</p>
                  <p className="text-sm font-heading font-bold text-primary">{s.production}</p>
                </div>
              )}
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="col-span-full py-12 text-center">
              <p className="text-sm text-muted-foreground">Nenhum vendedor encontrado</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}