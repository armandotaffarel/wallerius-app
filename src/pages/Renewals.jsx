import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { RefreshCw, AlertTriangle, Clock, CheckCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";
import StatusBadge from "../components/shared/StatusBadge";
import StatCard from "../components/shared/StatCard";

const mockRenewals = [
  { id: "r1", policy_number: "APL-2025-0487", client_name: "Fazenda Boa Vista Ltda", insurer: "Brasilseg", insurance_line: "Rural / Agrícola", premium: 85000, expiry_date: "2026-04-05", days_to_expiry: 6, status: "pending", priority: "critical" },
  { id: "r2", policy_number: "APL-2025-0312", client_name: "Agropecuária São José", insurer: "Mapfre", insurance_line: "Equipamentos", premium: 42000, expiry_date: "2026-04-12", days_to_expiry: 13, status: "in_progress", priority: "high" },
  { id: "r3", policy_number: "APL-2025-0298", client_name: "Cooperativa Cerrado Verde", insurer: "Swiss Re", insurance_line: "Patrimonial", premium: 120000, expiry_date: "2026-04-20", days_to_expiry: 21, status: "pending", priority: "medium" },
  { id: "r4", policy_number: "APL-2025-0156", client_name: "Grãos do Pampa S/A", insurer: "Essor", insurance_line: "Rural / Agrícola", premium: 210000, expiry_date: "2026-04-30", days_to_expiry: 31, status: "in_progress", priority: "medium" },
  { id: "r5", policy_number: "APL-2025-0089", client_name: "Transportes Agro MT", insurer: "Tokio Marine", insurance_line: "Auto / Frota", premium: 65000, expiry_date: "2026-05-15", days_to_expiry: 46, status: "pending", priority: "low" },
  { id: "r6", policy_number: "APL-2025-0521", client_name: "Laticínios Serra Gaúcha", insurer: "Porto Seguro", insurance_line: "Vida em Grupo", premium: 28000, expiry_date: "2026-04-08", days_to_expiry: 9, status: "pending", priority: "critical" },
];

export default function Renewals() {
  const [renewals, setRenewals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await base44.entities.Renewal.list("-created_date", 100);
      setRenewals(data.length > 0 ? data : mockRenewals);
      setLoading(false);
    };
    load();
  }, []);

  const critical = renewals.filter((r) => r.priority === "critical").length;
  const high = renewals.filter((r) => r.priority === "high").length;
  const inProgress = renewals.filter((r) => r.status === "in_progress").length;

  const formatCurrency = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 0 })}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Renovações" subtitle="Acompanhe as apólices com vencimento próximo" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Pendentes" value={renewals.length.toString()} icon={RefreshCw} />
        <StatCard title="Críticas (≤7 dias)" value={critical.toString()} icon={AlertTriangle} />
        <StatCard title="Em Andamento" value={inProgress.toString()} icon={Clock} />
        <StatCard title="Prêmio em Risco" value={formatCurrency(renewals.reduce((a, r) => a + (r.premium || 0), 0))} icon={CheckCircle} />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Apólice</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Cliente</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden md:table-cell">Seguradora</th>
                  <th className="text-right text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Prêmio</th>
                  <th className="text-center text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Vencimento</th>
                  <th className="text-center text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Prioridade</th>
                  <th className="text-center text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {renewals.map((r) => (
                  <tr key={r.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 text-sm font-mono text-foreground">{r.policy_number}</td>
                    <td className="px-4 py-3 text-sm text-foreground">{r.client_name}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground hidden md:table-cell">{r.insurer}</td>
                    <td className="px-4 py-3 text-sm text-foreground font-medium text-right">{formatCurrency(r.premium)}</td>
                    <td className="px-4 py-3 text-center">
                      <div>
                        <p className="text-xs text-foreground">{r.expiry_date}</p>
                        <p className="text-[11px] text-muted-foreground">{r.days_to_expiry} dias</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center"><StatusBadge status={r.priority} /></td>
                    <td className="px-4 py-3 text-center"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}