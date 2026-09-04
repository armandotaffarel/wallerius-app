import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Users, MapPin, Building2, Briefcase, Layers } from "lucide-react";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import Avatar from "@/components/central/Avatar";
import StatusPill from "@/components/central/StatusPill";
import { fmtBRL } from "@/lib/salesCentralData";
import { computeWalletDistribution } from "@/lib/salesCentralData";

export default function EquipeTab({ base, vendedores, metrics }) {
  const navigate = useNavigate();
  const dist = useMemo(() => computeWalletDistribution(base), [base]);

  const orgRows = useMemo(() => {
    return vendedores.map((v) => {
      const m = metrics.find((x) => x.email === v.email);
      const reseller = base.resellers.find((r) => r.id === v.reseller_id);
      const clientsCount = base.clients.filter((c) => c.salesperson_email === v.email).length;
      const oppsCount = base.opportunities.filter((o) => o.salesperson_email === v.email && !["won", "lost"].includes(o.stage)).length;
      return { v, m, reseller, clientsCount, oppsCount };
    }).sort((a, b) => b.clientsCount - a.clientsCount);
  }, [vendedores, metrics, base]);

  const totalClients = base.clients.length;
  const distributed = base.clients.filter((c) => c.salesperson_email).length;
  const coverage = totalClients > 0 ? Math.round((distributed / totalClients) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SalesCentralKpi icon={Users} label="Vendedores Ativos" value={String(vendedores.length)} tone="blue" />
        <SalesCentralKpi icon={Briefcase} label="Clientes na Carteira" value={String(distributed)} tone="default" sub={`${coverage}% cobertura`} />
        <SalesCentralKpi icon={Building2} label="Revendas" value={String(base.resellers.filter((r) => r.status === "active").length)} tone="green" />
        <SalesCentralKpi icon={MapPin} label="Regiões Atendidas" value={String(dist.byState.length)} tone="orange" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Organização da Equipe */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-soft overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h3 className="text-sm font-heading font-semibold">Organização da Equipe</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">Carga de atendimento e responsabilidade territorial</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40 text-muted-foreground text-xs uppercase tracking-wide">
                  <th className="text-left font-medium px-4 py-2">Vendedor</th>
                  <th className="text-left font-medium px-3 py-2 hidden md:table-cell">Revenda</th>
                  <th className="text-center font-medium px-3 py-2">Clientes</th>
                  <th className="text-center font-medium px-3 py-2 hidden md:table-cell">Opps Abertas</th>
                  <th className="text-center font-medium px-3 py-2">Carga</th>
                  <th className="text-center font-medium px-3 py-2 hidden lg:table-cell">Status</th>
                </tr>
              </thead>
              <tbody>
                {orgRows.map(({ v, m, reseller, clientsCount, oppsCount }) => (
                  <tr key={v.email} className="border-t border-border/60 hover:bg-muted/30 cursor-pointer" onClick={() => navigate(`/central-vendedores/vendedor/${encodeURIComponent(v.email)}`)}>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={v.nickname || v.full_name} email={v.email} size={32} />
                        <span className="font-medium truncate">{v.nickname || v.full_name || v.email}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2.5 hidden md:table-cell text-muted-foreground truncate">{reseller?.name || "—"}</td>
                    <td className="px-3 py-2.5 text-center">{clientsCount}</td>
                    <td className="px-3 py-2.5 text-center hidden md:table-cell">{oppsCount}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`text-xs font-medium ${m?.workload > 80 ? "text-destructive" : m?.workload > 40 ? "text-chart-3" : "text-muted-foreground"}`}>{m?.workload || 0}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center hidden lg:table-cell">{m && <StatusPill status={m.status} />}</td>
                  </tr>
                ))}
                {orgRows.length === 0 && <tr><td colSpan={6} className="text-center text-muted-foreground py-8 text-sm">Nenhum vendedor.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        {/* Distribuição da Carteira */}
        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl shadow-soft p-4">
            <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><MapPin className="h-4 w-4 text-primary" /> Distribuição por Região</h3>
            <DistBars data={dist.byState} total={totalClients} />
          </div>
          <div className="bg-card border border-border rounded-xl shadow-soft p-4">
            <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><Building2 className="h-4 w-4 text-secondary" /> Distribuição por Revenda</h3>
            <DistBars data={dist.byReseller} total={totalClients} />
          </div>
        </div>
      </div>

      {/* Cobertura Comercial */}
      <div className="bg-card border border-border rounded-xl shadow-soft p-4">
        <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><Layers className="h-4 w-4 text-chart-4" /> Cobertura Comercial</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <CoverageStat label="Clientes Atribuídos" value={distributed} tone="secondary" />
          <CoverageStat label="Sem Vendedor" value={totalClients - distributed} tone="destructive" />
          <CoverageStat label="% Cobertura" value={`${coverage}%`} tone="primary" />
          <CoverageStat label="Média por Vendedor" value={vendedores.length > 0 ? Math.round(distributed / vendedores.length) : 0} tone="default" />
        </div>
        <div className="h-2 bg-muted rounded-full overflow-hidden mt-4">
          <div className="h-full bg-secondary rounded-full transition-all" style={{ width: `${coverage}%` }} />
        </div>
      </div>
    </div>
  );
}

function DistBars({ data, total }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <div className="space-y-2.5">
      {data.slice(0, 8).map((d) => (
        <div key={d.label}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium truncate">{d.label}</span>
            <span className="text-xs text-muted-foreground">{d.value}</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-primary/70 rounded-full" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
      {data.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Sem dados de distribuição.</p>}
    </div>
  );
}

function CoverageStat({ label, value, tone }) {
  const cls = {
    secondary: "text-secondary", destructive: "text-destructive", primary: "text-primary", default: "text-foreground",
  };
  return (
    <div className="bg-muted/30 rounded-lg p-3 text-center">
      <p className={`text-2xl font-heading font-semibold ${cls[tone] || cls.default}`}>{value}</p>
      <p className="text-[11px] text-muted-foreground mt-1">{label}</p>
    </div>
  );
}