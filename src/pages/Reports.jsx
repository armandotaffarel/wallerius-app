import { useState, useEffect } from "react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { BarChart3, Download, Filter } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import CommissionsReportTab from "../components/reports/CommissionsReportTab";
import ClosedQuotesReportTab from "../components/reports/ClosedQuotesReportTab";

const monthlyPremium = [
  { m: "Abr/25", premium: 38000, commission: 4560 },
  { m: "Mai/25", premium: 52000, commission: 6240 },
  { m: "Jun/25", premium: 45000, commission: 5400 },
  { m: "Jul/25", premium: 67000, commission: 8040 },
  { m: "Ago/25", premium: 71000, commission: 8520 },
  { m: "Set/25", premium: 58000, commission: 6960 },
  { m: "Out/25", premium: 83000, commission: 9960 },
  { m: "Nov/25", premium: 76000, commission: 9120 },
  { m: "Dez/25", premium: 61000, commission: 7320 },
  { m: "Jan/26", premium: 95000, commission: 11400 },
  { m: "Fev/26", premium: 88000, commission: 10560 },
  { m: "Mar/26", premium: 102000, commission: 12240 },
];

const funnelData = [
  { stage: "Leads", count: 142, color: "hsl(225 72% 37%)" },
  { stage: "Contato", count: 98, color: "hsl(225 72% 45%)" },
  { stage: "Proposta", count: 67, color: "hsl(38 92% 50%)" },
  { stage: "Negociação", count: 41, color: "hsl(280 65% 60%)" },
  { stage: "Fechado", count: 28, color: "hsl(116 47% 52%)" },
];

const resellerData = [
  { name: "IRRICAMPO", premium: 38500 },
  { name: "MS IRRIGAÇÃO", premium: 31200 },
  { name: "IRRIGAMISSÕES", premium: 24800 },
  { name: "IRRIGANORTE", premium: 18600 },
];

const TABS = ["Produção", "Comissões", "Cotações Fechadas", "Funil de Vendas", "Revendas", "Renovações em Risco"];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg p-3 text-xs shadow-xl">
      <p className="font-semibold mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>
          {p.name}: {p.name.includes("R$") || p.dataKey.includes("premium") || p.dataKey.includes("commission")
            ? `R$ ${Number(p.value).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : p.value}
        </p>
      ))}
    </div>
  );
};

export default function Reports() {
  const [tab, setTab] = useState(TABS[0]);
  const [period, setPeriod] = useState("12");
  const [policies, setPolicies] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [closedSalesperson, setClosedSalesperson] = useState("todos");
  const [closedPeriod, setClosedPeriod] = useState("12");

  useEffect(() => {
    base44.entities.Policy.list("-end_date", 50).then(data => {
      const now = new Date();
      const risk = data.filter(p => {
        if (!p.end_date || p.status !== "active") return false;
        const days = Math.ceil((new Date(p.end_date) - now) / (1000 * 60 * 60 * 24));
        return days <= 60 && days >= 0;
      });
      setPolicies(risk);
    }).catch(() => {});
    base44.entities.Commission.list("-created_date", 500).then(setCommissions).catch(() => {});
    base44.entities.Quote.list("-negotiation_closed_at", 500).then(setQuotes).catch(() => {});
  }, []);

  const slicedMonthly = monthlyPremium.slice(-parseInt(period));
  const totalPremium = slicedMonthly.reduce((s, d) => s + d.premium, 0);
  const totalCommission = slicedMonthly.reduce((s, d) => s + d.commission, 0);
  const conversionRate = Math.round((funnelData.find(f => f.stage === "Fechado").count / funnelData[0].count) * 100);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Relatórios</h1>
          <p className="text-sm text-muted-foreground mt-1">Análise completa do desempenho comercial</p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-36 bg-muted/50 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="3">Últimos 3 meses</SelectItem>
              <SelectItem value="6">Últimos 6 meses</SelectItem>
              <SelectItem value="12">Últimos 12 meses</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm"><Download className="h-4 w-4 mr-2" />Exportar</Button>
        </div>
      </div>

      {/* KPIs do período */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Prêmio no Período", value: `R$ ${totalPremium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: "Comissões Geradas", value: `R$ ${totalCommission.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: "Taxa de Conversão", value: `${conversionRate}%` },
          { label: "Renovações em Risco", value: policies.length || "—" },
        ].map(k => (
          <div key={k.label} className="bg-card border border-border rounded-xl p-4">
            <p className="text-xs text-muted-foreground">{k.label}</p>
            <p className="text-xl font-heading font-bold text-foreground mt-1">{k.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 flex-wrap">
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 rounded-lg border text-sm font-medium transition-all ${tab === t ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border text-muted-foreground hover:border-primary/40"}`}>{t}</button>
        ))}
      </div>

      <div className="bg-card border border-border rounded-xl p-5">
        {tab === "Produção" && (
          <div>
            <h3 className="text-sm font-semibold mb-4">Prêmio Emitido vs Comissão — {period} meses</h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={slicedMonthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 35% 18%)" />
                <XAxis dataKey="m" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={v => `${v/1000}k`} />
                <Tooltip content={<CustomTooltip />} />
                <Bar dataKey="premium" name="Prêmio" fill="hsl(225 72% 37%)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="commission" name="Comissão" fill="hsl(116 47% 52%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {tab === "Comissões" && <CommissionsReportTab commissions={commissions} />}

        {tab === "Cotações Fechadas" && (
          <ClosedQuotesReportTab
            quotes={quotes}
            salesperson={closedSalesperson}
            onSalespersonChange={setClosedSalesperson}
            period={closedPeriod}
            onPeriodChange={setClosedPeriod}
          />
        )}

        {tab === "Funil de Vendas" && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold">Funil de Conversão</h3>
              <span className="text-xs text-muted-foreground">Conversão final: {conversionRate}%</span>
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              {funnelData.map((f, i) => {
                const width = Math.round((f.count / funnelData[0].count) * 100);
                return (
                  <div key={f.stage}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-foreground font-medium">{f.stage}</span>
                      <span className="text-muted-foreground">{f.count} oportunidades</span>
                    </div>
                    <div className="h-10 bg-muted rounded-lg overflow-hidden flex items-center">
                      <div className="h-full rounded-lg flex items-center justify-end pr-3 transition-all" style={{ width: `${width}%`, background: f.color }}>
                        <span className="text-xs font-bold text-white">{width}%</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === "Revendas" && (
          <div>
            <h3 className="text-sm font-semibold mb-4">Produção por Revenda — Mês Atual</h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={resellerData} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 11, fill: "hsl(215 20% 55%)" }} axisLine={false} tickLine={false} tickFormatter={v => `R$ ${v/1000}k`} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 12, fill: "hsl(215 20% 65%)" }} axisLine={false} tickLine={false} width={120} />
                <Tooltip formatter={v => [`R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, "Prêmio"]} contentStyle={{ background: "hsl(222 47% 11%)", border: "1px solid hsl(222 35% 18%)", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="premium" fill="hsl(225 72% 37%)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {tab === "Renovações em Risco" && (
          <div>
            <h3 className="text-sm font-semibold mb-4">Apólices a Vencer nos próximos 60 dias</h3>
            {policies.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma renovação em risco no momento</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs text-muted-foreground uppercase tracking-wider">
                      <th className="text-left py-2 px-3">Apólice</th>
                      <th className="text-left py-2 px-3">Cliente</th>
                      <th className="text-left py-2 px-3">Vencimento</th>
                      <th className="text-right py-2 px-3">Prêmio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {policies.map(p => (
                      <tr key={p.id} className="border-b border-border/50">
                        <td className="py-2.5 px-3 font-mono text-xs">{p.policy_number}</td>
                        <td className="py-2.5 px-3">{p.client_name}</td>
                        <td className="py-2.5 px-3 text-destructive">{new Date(p.end_date).toLocaleDateString("pt-BR")}</td>
                        <td className="py-2.5 px-3 text-right">R$ {(p.premium || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}