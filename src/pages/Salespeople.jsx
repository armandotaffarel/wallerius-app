import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Search, UserCheck, Mail, Download } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { exportToCsv } from "@/lib/exportCsv";

export default function Salespeople() {
  useOutletContext();
  const [salespeople, setSalespeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const load = async () => {
      const users = await base44.entities.User.list("-created_date", 100);
      setSalespeople(users.filter(u => ["vendedor", "admin_revenda", "backoffice", "master"].includes(u.role)));
      setLoading(false);
    };
    load();
  }, []);

  const displayName = (s) => s.nickname || s.display_name || s.full_name || "-";

  const filtered = salespeople.filter(s => !search || displayName(s).toLowerCase().includes(search.toLowerCase()) || s.email?.toLowerCase().includes(search.toLowerCase()));

  const roleLabel = (role) => ({ master: "Master", admin_revenda: "Revenda", vendedor: "Vendedor", backoffice: "Operador" }[role] || role);
  const roleColor = (role) => ({ master: "text-chart-3 bg-chart-3/10", admin_revenda: "text-primary bg-primary/10", vendedor: "text-secondary bg-secondary/10", backoffice: "text-muted-foreground bg-muted" }[role] || "text-muted-foreground bg-muted");

  const handleExport = () => {
    const rows = filtered.map(s => ({
      "Nome": displayName(s),
      "E-mail": s.email || "",
      "Função": roleLabel(s.role),
      "Status": s.status !== "inactive" ? "Ativo" : "Inativo",
    }));
    exportToCsv(`vendedores_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Vendedores & Equipe</h1>
          <p className="text-sm text-muted-foreground mt-1">{filtered.length} usuários ativos</p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
          <Download className="h-4 w-4 mr-2" /> Exportar
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar vendedor..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <UserCheck className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">Nenhum vendedor cadastrado</p>
          <p className="text-xs text-muted-foreground">Crie usuários na aba "Usuários"</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(s => (
            <div key={s.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center">
                  <span className="text-base font-bold text-primary">{displayName(s).charAt(0)?.toUpperCase() || "U"}</span>
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">{displayName(s)}</p>
                  <p className="text-[11px] text-muted-foreground">{s.email}</p>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${roleColor(s.role)}`}>{roleLabel(s.role)}</span>
                </div>
              </div>
              {s.phone && <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3"><Mail className="h-3 w-3" />{s.phone}</div>}
              <div className="border-t border-border pt-3 flex justify-between text-center">
                <div><p className="text-xs text-muted-foreground">Status</p><p className={`text-sm font-semibold ${s.status !== "inactive" ? "text-secondary" : "text-muted-foreground"}`}>{s.status !== "inactive" ? "Ativo" : "Inativo"}</p></div>
                <div><p className="text-xs text-muted-foreground">Função</p><p className="text-sm font-semibold text-foreground">{roleLabel(s.role)}</p></div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}