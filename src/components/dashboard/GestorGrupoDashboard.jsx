import { useState, useEffect, useMemo } from "react";
import { DollarSign, Users, Store, ShieldCheck, TrendingUp, FileText } from "lucide-react";
import { base44 } from "@/api/base44Client";
import StatCard from "@/components/shared/StatCard";
import InsurerBadge from "@/components/shared/InsurerBadge";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";
import PeriodFilter from "@/components/shared/PeriodFilter";

// Dashboard do Gestor de Grupo: mostra APENAS os dados do grupo do usuário
// (RLS já filtra Quote/Policy/Commission/Reseller pelo grupo_id). O objetivo é
// dar visibilidade de fechamentos/prêmio/comissão ao gestor do parceiro, sem
// expor dados de outros grupos. Inclui um painel de verificação de escopo para
// o gestor conferir quais revendas/vendedores ele está enxergando.
export default function GestorGrupoDashboard({ user }) {
  const [loading, setLoading] = useState(true);
  const [resellers, setResellers] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });

  useEffect(() => {
    const load = async () => {
      const [resData, polData, comData, quoteData] = await Promise.all([
        base44.entities.Reseller.list("-created_date", 200),
        base44.entities.Policy.list("-created_date", 1000),
        base44.entities.Commission.list("-created_date", 1000),
        base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500),
      ]);
      setResellers(resData || []);
      setPolicies(polData || []);
      setCommissions(comData || []);
      setQuotes(quoteData || []);
      setLoading(false);
    };
    load();
  }, []);

  // Reseller name lookup
  const resellerName = useMemo(() => {
    const map = {};
    resellers.forEach((r) => { map[r.id] = r.name; });
    return map;
  }, [resellers]);

  // Constrói lista de fechamentos (policies + quotes efetivadas), como no Closings.
  const closings = useMemo(() => {
    const fromPolicies = policies.map((p) => {
      const isImportedExcel = /^FCH-|^LEG-/i.test(p.policy_number || "");
      return {
        id: `p-${p.id}`,
        _isPolicy: true,
        process_number: p.policy_number,
        client_name: p.client_name,
        closed_insurer: p.insurer,
        type: p.insurance_line,
        salesperson_name: p.salesperson_name || p.salesperson_email,
        salesperson_email: p.salesperson_email,
        reseller_name: resellerName[p.reseller_id] || p.reseller_id,
        net_premium: p.net_premium || p.premium || 0,
        total_premium: p.premium || p.net_premium || 0,
        commission_value: p.commission_value || 0,
        base_date: isImportedExcel ? (p.start_date || p.created_date) : p.created_date,
      };
    });
    const fromQuotes = quotes.map((q) => ({
      id: `q-${q.id}`,
      process_number: q.process_number,
      client_name: q.client_name,
      closed_insurer: q.closed_insurer,
      type: q.closed_type || q.type,
      salesperson_name: q.salesperson_name || q.salesperson_email,
      salesperson_email: q.salesperson_email,
      reseller_name: resellerName[q.reseller_id] || q.reseller_id,
      net_premium: q.net_premium || 0,
      total_premium: q.total_premium || q.premium_estimate || 0,
      commission_value: q.worked_commission || 0,
      base_date: q.effectuated_at || q.closing_coverage_start || q.updated_date,
    }));
    return [...fromQuotes, ...fromPolicies];
  }, [policies, quotes, resellerName]);

  const periodRange = getPeriodRange(periodKey, customRange);
  const filteredClosings = useMemo(
    () => closings.filter((c) => isDateInRange(c.base_date, periodRange)),
    [closings, periodRange]
  );

  // KPIs
  const totalPremium = filteredClosings.reduce((s, c) => s + (c.total_premium || 0), 0);
  const totalCommission = filteredClosings.reduce((s, c) => s + (c.commission_value || 0), 0);
  const closingsCount = filteredClosings.length;

  // Comissão realizada (Received) — apenas comissões com status "received"
  const realizedCommission = commissions
    .filter((c) => isDateInRange(c.payment_date || c.month_reference, periodRange))
    .filter((c) => c.status === "received")
    .reduce((s, c) => s + (c.commission_value || 0), 0);

  // Escopo: revendas + vendedores vinculados ao grupo (visíveis ao gestor)
  const vendedores = useMemo(() => {
    const map = new Map();
    filteredClosings.forEach((c) => {
      if (!c.salesperson_email) return;
      const key = c.salesperson_email;
      if (!map.has(key)) {
        map.set(key, {
          email: key,
          name: c.salesperson_name || key,
          reseller_name: c.reseller_name || "—",
          premium: 0,
          count: 0,
        });
      }
      const v = map.get(key);
      v.premium += c.total_premium || 0;
      v.count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.premium - a.premium);
  }, [filteredClosings]);

  const resellersInScope = useMemo(() => {
    const map = new Map();
    filteredClosings.forEach((c) => {
      const key = c.reseller_name;
      if (!key) return;
      if (!map.has(key)) map.set(key, { name: key, premium: 0, count: 0 });
      const r = map.get(key);
      r.premium += c.total_premium || 0;
      r.count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.premium - a.premium);
  }, [filteredClosings]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">
          Painel do Gestor
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Visão consolidada do seu grupo (somente revendas/vendedores vinculados a você)
        </p>
      </div>

      {/* Escopo do grupo — verificação rápida */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="h-4 w-4 text-secondary" />
          <h3 className="text-sm font-semibold">Escopo do seu grupo</h3>
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
              <Store className="h-3 w-3" /> Revendas no seu escopo
            </p>
            {resellers.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhuma revenda vinculada ao seu grupo.</p>
            ) : (
              <ul className="space-y-1.5">
                {resellers.map((r) => (
                  <li key={r.id} className="text-xs flex items-center justify-between">
                    <span className="text-foreground">{r.name}</span>
                    <span className="text-muted-foreground">{r.status || "—"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
              <Users className="h-3 w-3" /> Vendedores com produção no período
            </p>
            {vendedores.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum vendedor com fechamentos no período.</p>
            ) : (
              <ul className="space-y-1.5">
                {vendedores.map((v) => (
                  <li key={v.email} className="text-xs flex items-center justify-between">
                    <span className="text-foreground">{v.name}</span>
                    <span className="text-muted-foreground">{v.reseller_name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* KPIs principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Prêmio Emitido" value={`R$ ${totalPremium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="primary" />
        <StatCard icon={DollarSign} label="Comissão Calculada" value={`R$ ${totalCommission.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="secondary" />
        <StatCard icon={DollarSign} label="Comissão Recebida" value={`R$ ${realizedCommission.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} color="chart3" />
        <StatCard icon={FileText} label="Fechamentos" value={closingsCount} color="primary" />
      </div>

      <PeriodFilter value={periodKey} onChange={setPeriodKey} customRange={customRange} onCustomRangeChange={setCustomRange} />

      {/* Detalhe por vendedor */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" /> Produção por Vendedor
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="pb-2 font-medium">Vendedor</th>
                <th className="pb-2 font-medium">Revenda</th>
                <th className="pb-2 font-medium text-right">Fechamentos</th>
                <th className="pb-2 font-medium text-right">Prêmio Emitido</th>
                <th className="pb-2 font-medium text-right">% do Total</th>
              </tr>
            </thead>
            <tbody>
              {vendedores.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-muted-foreground text-xs">
                    Nenhum vendedor com fechamentos no período selecionado.
                  </td>
                </tr>
              ) : vendedores.map((v) => (
                <tr key={v.email} className="border-b border-border/50 last:border-0">
                  <td className="py-2.5 font-medium">{v.name}</td>
                  <td className="py-2.5 text-muted-foreground">{v.reseller_name}</td>
                  <td className="py-2.5 text-right">{v.count}</td>
                  <td className="py-2.5 text-right font-medium">
                    R$ {v.premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 text-right text-muted-foreground">
                    {totalPremium > 0 ? ((v.premium / totalPremium) * 100).toFixed(1) : "0.0"}%
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="text-xs font-semibold border-t-2 border-border">
                <td className="pt-2.5" colSpan={2}>Total</td>
                <td className="pt-2.5 text-right">{vendedores.reduce((s, v) => s + v.count, 0)}</td>
                <td className="pt-2.5 text-right">
                  R$ {totalPremium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className="pt-2.5 text-right">100%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Detalhe por revenda */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <Store className="h-4 w-4 text-primary" /> Produção por Revenda
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="pb-2 font-medium">Revenda</th>
                <th className="pb-2 font-medium text-right">Fechamentos</th>
                <th className="pb-2 font-medium text-right">Prêmio Emitido</th>
              </tr>
            </thead>
            <tbody>
              {resellersInScope.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-muted-foreground text-xs">
                    Nenhuma revenda com fechamentos no período selecionado.
                  </td>
                </tr>
              ) : resellersInScope.map((r) => (
                <tr key={r.name} className="border-b border-border/50 last:border-0">
                  <td className="py-2.5 font-medium">{r.name}</td>
                  <td className="py-2.5 text-right">{r.count}</td>
                  <td className="py-2.5 text-right font-medium">
                    R$ {r.premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabela de fechamentos (somente leitura) */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" /> Fechamentos recentes (somente leitura)
        </h3>
        <div className="overflow-x-auto max-h-[480px]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card">
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="pb-2 pt-1 font-medium">Processo</th>
                <th className="pb-2 pt-1 font-medium">Cliente</th>
                <th className="pb-2 pt-1 font-medium">Seguradora</th>
                <th className="pb-2 pt-1 font-medium">Vendedor</th>
                <th className="pb-2 pt-1 font-medium text-right">Prêmio Total</th>
                <th className="pb-2 pt-1 font-medium text-right">Comissão</th>
              </tr>
            </thead>
            <tbody>
              {filteredClosings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-muted-foreground text-xs">
                    Nenhum fechamento no período selecionado.
                  </td>
                </tr>
              ) : filteredClosings
                .sort((a, b) => new Date(b.base_date || 0) - new Date(a.base_date || 0))
                .slice(0, 50)
                .map((c) => (
                  <tr key={c.id} className="border-b border-border/50 last:border-0">
                    <td className="py-2 text-xs font-mono">{c.process_number || "—"}</td>
                    <td className="py-2 text-xs">{c.client_name || "—"}</td>
                    <td className="py-2 text-xs"><InsurerBadge name={c.closed_insurer} /></td>
                    <td className="py-2 text-xs text-muted-foreground">{c.salesperson_name || "—"}</td>
                    <td className="py-2 text-xs text-right font-medium">
                      R$ {(c.total_premium || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-2 text-xs text-right">
                      R$ {(c.commission_value || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {filteredClosings.length > 50 && (
          <p className="text-xs text-muted-foreground text-center mt-3">
            Mostrando 50 mais recentes de {filteredClosings.length} fechamentos.
          </p>
        )}
      </div>
    </div>
  );
}