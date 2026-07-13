import StatusBadge from "@/components/shared/StatusBadge";

export default function ResellerCommissionsTable({ commissions }) {
  const sorted = [...commissions].sort((a, b) => new Date(b.created_date) - new Date(a.created_date)).slice(0, 10);

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">Comissões Recentes da Equipe</h3>
      {sorted.length === 0 ? (
        <p className="text-xs text-muted-foreground text-center py-8">Nenhuma comissão registrada</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border">
                {["Cliente", "Apólice", "Comissão", "Status"].map((h) => (
                  <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((c) => (
                <tr key={c.id} className="border-b border-border/50">
                  <td className="px-3 py-2 text-sm text-foreground">{c.client_name}</td>
                  <td className="px-3 py-2 text-sm text-muted-foreground">{c.policy_number}</td>
                  <td className="px-3 py-2 text-sm text-secondary font-semibold">R$ {(c.commission_value || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                  <td className="px-3 py-2"><StatusBadge status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}