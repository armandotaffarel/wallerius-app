import { policyCommissionValue } from "@/lib/commissionCalc";

export default function ResellerCommissionsTable({ policies }) {
  const sorted = [...policies]
    .sort((a, b) => new Date(b.start_date || b.created_date) - new Date(a.start_date || a.created_date))
    .slice(0, 10);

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
                {["Cliente", "Apólice", "Seguradora", "Ramo", "Comissão"].map((h) => (
                  <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-3 py-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr key={p.id} className="border-b border-border/50">
                  <td className="px-3 py-2 text-sm text-foreground">{p.client_name}</td>
                  <td className="px-3 py-2 text-sm text-muted-foreground">{p.policy_number}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{p.insurer}</td>
                  <td className="px-3 py-2 text-xs text-muted-foreground">{p.insurance_line}</td>
                  <td className="px-3 py-2 text-sm text-secondary font-semibold">R$ {policyCommissionValue(p).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}