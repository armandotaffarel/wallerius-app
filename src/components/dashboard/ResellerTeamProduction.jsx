import { Users } from "lucide-react";

export default function ResellerTeamProduction({ policies, commissions, salespeople }) {
  const rows = salespeople.map((sp) => {
    const spPolicies = policies.filter((p) => p.salesperson_email === sp.email);
    const spCommissions = commissions.filter((c) => c.salesperson_email === sp.email);
    return {
      email: sp.email,
      name: sp.nickname || sp.display_name || sp.full_name || sp.email,
      policiesCount: spPolicies.length,
      premiumTotal: spPolicies.reduce((s, p) => s + (p.premium || 0), 0),
      commissionTotal: spCommissions.reduce((s, c) => s + (c.commission_value || 0), 0),
    };
  }).sort((a, b) => b.premiumTotal - a.premiumTotal);

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Users className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Produção por Vendedor</h3>
      </div>
      {rows.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhum vendedor vinculado a esta revenda</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                {["Vendedor", "Apólices", "Prêmio Total", "Comissão Total"].map((h) => (
                  <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email} className="border-b border-border/50">
                  <td className="px-3 py-2 text-sm text-foreground">{r.name}</td>
                  <td className="px-3 py-2 text-sm text-foreground">{r.policiesCount}</td>
                  <td className="px-3 py-2 text-sm text-foreground">R$ {r.premiumTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                  <td className="px-3 py-2 text-sm text-secondary font-semibold">R$ {r.commissionTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}