import { useState } from "react";
import { ChevronDown, ChevronRight, Building2, Users, Network, AlertCircle } from "lucide-react";
import { fmtBRL } from "@/lib/postEmission";

// Árvore Grupo → Revenda → Vendedor com produção agregada (apólices + negócios efetivados)
// A produção usa reseller_id / salesperson_email dos registros (carimbos que existem hoje).
export default function ArvoreVinculos({ grupos, resellers, users, policies, efetivados }) {
  const [open, setOpen] = useState({});

  const toggle = (key) => setOpen((s) => ({ ...s, [key]: !s[key] }));

  // Produção por revenda e por vendedor: soma net_premium (fallback premium_estimate)
  const prodByReseller = {};
  const prodByVendor = {};
  [...(policies || []), ...(efetivados || [])].forEach((r) => {
    const rid = r.reseller_id;
    const vendor = r.salesperson_email;
    const v = r.net_premium || r.premium || r.premium_estimate || 0;
    if (rid) prodByReseller[rid] = (prodByReseller[rid] || 0) + (v || 0);
    if (vendor) prodByVendor[vendor] = (prodByVendor[vendor] || 0) + (v || 0);
  });

  const countByReseller = {};
  const countByVendor = {};
  [...(policies || []), ...(efetivados || [])].forEach((r) => {
    if (r.reseller_id) countByReseller[r.reseller_id] = (countByReseller[r.reseller_id] || 0) + 1;
    if (r.salesperson_email) countByVendor[r.salesperson_email] = (countByVendor[r.salesperson_email] || 0) + 1;
  });

  const userByRole = (rid) => (users || []).filter((u) => u.role === "vendedor" && u.reseller_id === rid && u.status !== "inactive");
  const resellerByGrupo = (gid) => (resellers || []).filter((r) => r.grupo_id === gid);
  const resellersSemGrupo = (resellers || []).filter((r) => !r.grupo_id);

  const groupIcon = (id) => {
    if (open[`g-${id}`]) return <ChevronDown className="h-3.5 w-3.5" />;
    return <ChevronRight className="h-3.5 w-3.5" />;
  };

  return (
    <div className="space-y-2">
      {(grupos || []).length === 0 && resellersSemGrupo.length === 0 && (
        <p className="text-xs text-muted-foreground">Nenhum grupo ou revenda cadastrado ainda.</p>
      )}
      {(grupos || []).map((g) => {
        const revs = resellerByGrupo(g.id);
        const totalApolices = revs.reduce((acc, r) => acc + (countByReseller[r.id] || 0), 0);
        const totalProd = revs.reduce((acc, r) => acc + (prodByReseller[r.id] || 0), 0);
        return (
          <div key={g.id} className="border border-border rounded-lg bg-card overflow-hidden">
            <button onClick={() => toggle(`g-${g.id}`)} className="w-full flex items-center gap-2 px-3 py-2.5 bg-primary/5 hover:bg-primary/10">
              {groupIcon(g.id)}
              <Network className="h-4 w-4 text-primary" />
              <span className="font-heading font-semibold text-sm">{g.name}</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">· {g.tipo.replace("_", " ")}</span>
              <span className="ml-auto text-xs text-muted-foreground">
                {revs.length} revenda(s) · {totalApolices} apólice(s) · <span className="text-secondary font-medium">{fmtBRL(totalProd)}</span>
              </span>
            </button>
            {open[`g-${g.id}`] && (
              <div className="pl-7 py-2 space-y-1.5 bg-muted/20">
                {revs.length === 0 && <p className="text-xs text-muted-foreground px-2 py-1">Nenhuma revenda vinculada a este grupo.</p>}
                {revs.map((r) => {
                  const vendedores = userByRole(r.id);
                  return (
                    <div key={r.id} className="border border-border/60 rounded-md bg-card">
                      <button onClick={() => toggle(`r-${r.id}`)} className="w-full flex items-center gap-2 px-3 py-2 hover:bg-muted/30">
                        {open[`r-${r.id}`] ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        <Building2 className="h-3.5 w-3.5 text-secondary" />
                        <span className="text-sm font-medium">{r.name}</span>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {vendedores.length} vend. · {countByReseller[r.id] || 0} apólice(s) · <span className="text-secondary">{fmtBRL(prodByReseller[r.id] || 0)}</span>
                        </span>
                      </button>
                      {open[`r-${r.id}`] && (
                        <div className="pl-9 py-1 space-y-0.5">
                          {vendedores.length === 0 && <p className="text-xs text-muted-foreground px-2">Nenhum vendedor vinculado a esta revenda.</p>}
                          {vendedores.map((u) => (
                            <div key={u.id} className="flex items-center gap-2 px-2 py-1 text-xs rounded hover:bg-muted/40">
                              <Users className="h-3 w-3 text-muted-foreground" />
                              <span>{u.nickname || u.display_name || u.full_name || u.email}</span>
                              <span className="ml-auto text-muted-foreground">{countByVendor[u.email] || 0} apólice(s) · <span className="text-secondary">{fmtBRL(prodByVendor[u.email] || 0)}</span></span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      {resellersSemGrupo.length > 0 && (
        <div className="border border-chart-3/40 rounded-lg bg-chart-3/5 overflow-hidden">
          <button onClick={() => toggle("sem-grupo")} className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-chart-3/10">
            {open["sem-grupo"] ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            <AlertCircle className="h-4 w-4 text-chart-3" />
            <span className="font-heading font-semibold text-sm">Revendas sem grupo</span>
            <span className="ml-auto text-xs text-muted-foreground">{resellersSemGrupo.length} revenda(s) sem vínculo</span>
          </button>
          {open["sem-grupo"] && (
            <div className="pl-7 py-2 space-y-1 bg-muted/20">
              {resellersSemGrupo.map((r) => (
                <div key={r.id} className="flex items-center gap-2 px-2 py-1 text-xs">
                  <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="font-medium">{r.name}</span>
                  <span className="text-muted-foreground">· {userByRole(r.id).length} vend. · {countByReseller[r.id] || 0} apólice(s) · {fmtBRL(prodByReseller[r.id] || 0)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}