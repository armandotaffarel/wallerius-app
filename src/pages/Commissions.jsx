import { useState, useEffect } from "react";
import { DollarSign, TrendingUp, Clock, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";
import StatCard from "../components/shared/StatCard";
import StatusBadge from "../components/shared/StatusBadge";

const chartData = [
  { month: "Jan", received: 63000, expected: 68000 },
  { month: "Fev", received: 57000, expected: 61000 },
  { month: "Mar", received: 76500, expected: 78000 },
  { month: "Abr", received: 70500, expected: 74000 },
  { month: "Mai", received: 88500, expected: 90000 },
  { month: "Jun", received: 93000, expected: 95000 },
];

const mockCommissions = [
  { id: "c1", policy_number: "APL-2025-0521", client_name: "Fazenda Boa Vista Ltda", insurer: "Brasilseg", insurance_line: "Rural", premium: 85000, commission_rate: 15, commission_value: 12750, status: "received", month_reference: "2026-03" },
  { id: "c2", policy_number: "APL-2025-0487", client_name: "Agropecuária São José", insurer: "Mapfre", insurance_line: "Equipamentos", premium: 42000, commission_rate: 12, commission_value: 5040, status: "expected", month_reference: "2026-03" },
  { id: "c3", policy_number: "APL-2025-0312", client_name: "Cooperativa Cerrado Verde", insurer: "Swiss Re", insurance_line: "Patrimonial", premium: 120000, commission_rate: 18, commission_value: 21600, status: "pending", month_reference: "2026-03" },
  { id: "c4", policy_number: "APL-2025-0298", client_name: "Grãos do Pampa S/A", insurer: "Essor", insurance_line: "Rural", premium: 210000, commission_rate: 15, commission_value: 31500, status: "received", month_reference: "2026-03" },
  { id: "c5", policy_number: "APL-2025-0156", client_name: "Laticínios Serra Gaúcha", insurer: "Porto Seguro", insurance_line: "Vida", premium: 28000, commission_rate: 20, commission_value: 5600, status: "overdue", month_reference: "2026-02" },
];

const formatCurrency = (v) => `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 0 })}`;

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-popover border border-border rounded-lg p-3 shadow-xl">
      <p className="text-xs font-medium text-foreground mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs text-muted-foreground">
          {p.dataKey === "received" ? "Recebida" : "Prevista"}: {formatCurrency(p.value)}
        </p>
      ))}
    </div>
  );
};

export default function Commissions() {
  const [commissions, setCommissions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const data = await base44.entities.Commission.list("-created_date", 100);
      setCommissions(data.length > 0 ? data : mockCommissions);
      setLoading(false);
    };
    load();
  }, []);

  const totalReceived = commissions.filter((c) => c.status === "received").reduce((a, c) => a + (c.commission_value || 0), 0);
  const totalExpected = commissions.filter((c) => c.status === "expected").reduce((a, c) => a + (c.commission_value || 0), 0);
  const totalPending = commissions.filter((c) => c.status === "pending").reduce((a, c) => a + (c.commission_value || 0), 0);
  const totalOverdue = commissions.filter((c) => c.status === "overdue").reduce((a, c) => a + (c.commission_value || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Comissões" subtitle="Acompanhamento financeiro de comissões" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Recebida" value={formatCurrency(totalReceived)} icon={DollarSign} />
        <StatCard title="Prevista" value={formatCurrency(totalExpected)} icon={TrendingUp} />
        <StatCard title="Pendente" value={formatCurrency(totalPending)} icon={Clock} />
        <StatCard title="Atrasada" value={formatCurrency(totalOverdue)} icon={AlertTriangle} />
      </div>

      {/* Chart */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-heading font-semibold text-foreground mb-4">Comissões por Mês</h3>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222, 30%, 14%)" />
              <XAxis dataKey="month" tick={{ fill: "hsl(215, 20%, 55%)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tickFormatter={(v) => `${(v/1000).toFixed(0)}k`} tick={{ fill: "hsl(215, 20%, 55%)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              <Bar dataKey="received" fill="hsl(152, 60%, 45%)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expected" fill="hsl(217, 60%, 50%)" radius={[4, 4, 0, 0]} opacity={0.5} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Table */}
      {!loading && (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Apólice</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Cliente</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 hidden md:table-cell">Seguradora</th>
                  <th className="text-right text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Prêmio</th>
                  <th className="text-center text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Taxa</th>
                  <th className="text-right text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Comissão</th>
                  <th className="text-center text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {commissions.map((c) => (
                  <tr key={c.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 text-sm font-mono text-foreground">{c.policy_number}</td>
                    <td className="px-4 py-3 text-sm text-foreground">{c.client_name}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground hidden md:table-cell">{c.insurer}</td>
                    <td className="px-4 py-3 text-sm text-foreground text-right">{formatCurrency(c.premium)}</td>
                    <td className="px-4 py-3 text-sm text-center text-muted-foreground">{c.commission_rate}%</td>
                    <td className="px-4 py-3 text-sm font-semibold text-primary text-right">{formatCurrency(c.commission_value)}</td>
                    <td className="px-4 py-3 text-center"><StatusBadge status={c.status} /></td>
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