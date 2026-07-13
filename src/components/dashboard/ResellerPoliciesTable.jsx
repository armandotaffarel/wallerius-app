import StatusBadge from "@/components/shared/StatusBadge";

export default function ResellerPoliciesTable({ policies }) {
  const sorted = [...policies].sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).slice(0, 10);

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">Apólices Recentes da Equipe</h3>
      {sorted.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhuma apólice registrada</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                {["Cliente", "Apólice", "Prêmio", "Status"].map((h) => (
                  <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id} className="border-b border-border/50">
                  <td className="px-3 py-2 text-sm text-foreground">{p.client_name}</td>
                  <td className="px-3 py-2 text-sm text-muted-foreground">{p.policy_number}</td>
                  <td className="px-3 py-2 text-sm text-foreground">R$ {(p.premium || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                  <td className="px-3 py-2"><StatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}