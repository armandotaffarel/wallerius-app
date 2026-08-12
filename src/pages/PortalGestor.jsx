import { useState, useEffect, useMemo } from "react";
import { useOutletContext, Navigate } from "react-router-dom";
import { DollarSign, TrendingUp, Users, Store, Briefcase, ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import StatCard from "@/components/shared/StatCard";
import InsurerBadge from "@/components/shared/InsurerBadge";
import PeriodFilter from "@/components/shared/PeriodFilter";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getPeriodRange, isDateInRange } from "@/lib/periodPresets";

// Portal do Gestor Parceiro — visão específica para o papel `gestor_grupo`.
// Mostra APENAS prêmios e comissões das revendas e vendedores vinculados ao
// grupo do gestor. O filtro de escopo é garantido em 2 camadas:
//   1) RLS no backend (Quote/Policy/Commission/Reseller): só retornam registros
//      cujo `grupo_id` bate com o `user.data.grupo_id`.
//   2) Filtro explícito adicional aqui, por segurança e clareza visual.
const fmt = (v) =>
  `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const pct = (num, den) => (den > 0 ? ((num / den) * 100).toFixed(1) : "0.0") + "%";

export default function PortalGestor() {
  const { user, userRole } = useOutletContext();
  const [loading, setLoading] = useState(true);
  const [resellers, setResellers] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [commissions, setCommissions] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [periodKey, setPeriodKey] = useState("all");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [selectedReseller, setSelectedReseller] = useState("all");

  useEffect(() => {
    const load = async () => {
      // RLS já filtra por grupo_id — esses endpoints só retornam dados do escopo do gestor.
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

  // Defesa em profundidade: mesmo que a RLS falhe, refiltramos por grupo_id.
  // Se o usuário não tiver grupo_id definido, mostramos tudo o que vier; o gestor
  // sem grupo não deveria ter a role, e o backoffice/master não acessa aqui.
  const grupoId = user?.data?.grupo_id || user?.grupo_id || "";
  const scopeFilter = (rec) => !grupoId || !rec.grupo_id || rec.grupo_id === grupoId;

  const resellerName = useMemo(() => {
    const map = {};
    resellers.forEach((r) => { map[r.id] = r.name; });
    return map;
  }, [resellers]);

  // Constrói a lista de fechamentos (policies + quotes efetivadas) — mesmo padrão
  // do dashboard de gestor. Os valores já vem filtrados pelo grupo via RLS.
  const closings = useMemo(() => {
    const fromPolicies = policies
      .filter(scopeFilter)
      .filter((p) => selectedReseller === "all" || p.reseller_id === selectedReseller)
      .map((p) => {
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
          reseller_id: p.reseller_id,
          reseller_name: resellerName[p.reseller_id] || p.reseller_id || "—",
          net_premium: p.net_premium || p.premium || 0,
          total_premium: p.premium || p.net_premium || 0,
          commission_value: p.commission_value || 0,
          base_date: isImportedExcel ? (p.start_date || p.created_date) : p.created_date,
        };
      });
    const fromQuotes = quotes
      .filter(scopeFilter)
      .filter((q) => selectedReseller === "all" || q.reseller_id === selectedReseller)
      .map((q) => ({
        id: `q-${q.id}`,
        process_number: q.process_number,
        client_name: q.client_name,
        closed_insurer: q.closed_insurer,
        type: q.closed_type || q.type,
        salesperson_name: q.salesperson_name || q.salesperson_email,
        salesperson_email: q.salesperson_email,
        reseller_id: q.reseller_id,
        reseller_name: resellerName[q.reseller_id] || q.reseller_id || "—",
        net_premium: q.net_premium || 0,
        total_premium: q.total_premium || q.premium_estimate || 0,
        commission_value: q.worked_commission || 0,
        base_date: q.effectuated_at || q.closing_coverage_start || q.updated_date,
      }));
    return [...fromQuotes, ...fromPolicies];
  }, [policies, quotes, resellerName, selectedReseller, grupoId]);

  // Comissões no escopo (filtradas por reseller_id se selecionado)
  const scopedCommissions = useMemo(
    () =>
      commissions
        .filter(scopeFilter)
        .filter((c) => selectedReseller === "all" || c.reseller_id === selectedReseller),
    [commissions, selectedReseller, grupoId]
  );

  const periodRange = getPeriodRange(periodKey, customRange);
  const filteredClosings = useMemo(
    () => closings.filter((c) => isDateInRange(c.base_date, periodRange)),
    [closings, periodRange]
  );

  // --- KPIs principais ----------------------------------------------------
  const totalPremium = filteredClosings.reduce((s, c) => s + (c.total_premium || 0), 0);
  const totalCommission = filteredClosings.reduce((s, c) => s + (c.commission_value || 0), 0);
  const closingsCount = filteredClosings.length;

  // Comissões por status (no período selecionado pela data de pagamento/referência)
  const commissionStatus = useMemo(() => {
    const inPeriod = scopedCommissions.filter((c) =>
      isDateInRange(c.payment_date || c.month_reference, periodRange)
    );
    const sum = (list, key = "commission_value") =>
      list.reduce((s, c) => s + (Number(c[key]) || 0), 0);
    return {
      received: sum(inPeriod.filter((c) => c.status === "received"), "commission_value"),
      expected: sum(inPeriod.filter((c) => c.status === "expected" || c.status === "pending"), "gross_commission"),
      overdue: sum(inPeriod.filter((c) => c.status === "overdue"), "commission_value"),
      totalReceived: sum(scopedCommissions.filter((c) => c.status === "received")),
    };
  }, [scopedCommissions, periodRange]);

  // --- Produção por vendedor ---------------------------------------------
  const vendors = useMemo(() => {
    const map = new Map();
    filteredClosings.forEach((c) => {
      if (!c.salesperson_email) return;
      const key = c.salesperson_email;
      if (!map.has(key)) {
        map.set(key, {
          email: key,
          name: c.salesperson_name || key,
          reseller_name: c.reseller_name || "—",
          reseller_id: c.reseller_id,
          premium: 0,
          commission: 0,
          count: 0,
          commissionReceived: 0,
          commissionExpected: 0,
          commissionOverdue: 0,
        });
      }
      const v = map.get(key);
      v.premium += c.total_premium || 0;
      v.commission += c.commission_value || 0;
      v.count += 1;
    });
    // Comissões por vendedor (status breakdown)
    scopedCommissions
      .filter((c) => isDateInRange(c.payment_date || c.month_reference, periodRange))
      .forEach((c) => {
        const key = c.salesperson_email;
        if (!key || !map.has(key)) return;
        const v = map.get(key);
        if (c.status === "received") v.commissionReceived += Number(c.commission_value) || 0;
        else if (c.status === "overdue") v.commissionOverdue += Number(c.commission_value) || 0;
        else v.commissionExpected += Number(c.gross_commission || c.commission_value) || 0;
      });
    return Array.from(map.values()).sort((a, b) => b.premium - a.premium);
  }, [filteredClosings, scopedCommissions, periodRange]);

  // --- Produção por revenda ----------------------------------------------
  const resellersInScope = useMemo(() => {
    const map = new Map();
    filteredClosings.forEach((c) => {
      const key = c.reseller_id || c.reseller_name;
      if (!key) return;
      if (!map.has(key)) map.set(key, { id: c.reseller_id, name: c.reseller_name, premium: 0, count: 0 });
      const r = map.get(key);
      r.premium += c.total_premium || 0;
      r.count += 1;
    });
    return Array.from(map.values()).sort((a, b) => b.premium - a.premium);
  }, [filteredClosings]);

  // Bloqueia acesso de outros perfis — o portal é exclusivo do gestor de grupo.
  if (userRole !== "gestor_grupo") {
    return <Navigate to="/" replace />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  // Lista de revendas para o dropdown (somente as do escopo do gestor)
  const scopeResellersForFilter = resellers.filter(scopeFilter);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabeçalho do Portal */}
      <div className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <Briefcase className="h-5 w-5 text-primary" />
              <h1 className="text-2xl font-heading font-bold text-foreground">Portal do Gestor Parceiro</h1>
            </div>
            <p className="text-sm text-muted-foreground">
              Volume de prêmios e comissões das revendas e vendedores vinculados à sua carteira.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs px-3 py-1.5 bg-secondary/10 text-secondary rounded-full border border-secondary/20">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Escopo filtrado pelo seu grupo</span>
          </div>
        </div>
      </div>

      {/* Escopo do grupo — confirma quais revendas o gestor está enxergando */}
      <div className="bg-card border border-border rounded-xl p-5">
        <div className="flex items-center gap-2 mb-3">
          <Store className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Revendas no seu escopo ({scopeResellersForFilter.length})</h3>
        </div>
        {scopeResellersForFilter.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhuma revenda vinculada ao seu grupo. Se isto estiver incorreto, contate o administrador.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {scopeResellersForFilter.map((r) => (
              <span key={r.id} className="text-xs px-2.5 py-1 bg-muted/60 border border-border rounded-full text-foreground">
                {r.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Filtros: período + revenda (somente as do escopo) */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground shrink-0">Revenda:</span>
          <Select value={selectedReseller} onValueChange={setSelectedReseller}>
            <SelectTrigger className="w-56 bg-muted/50"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as revendas do meu escopo</SelectItem>
              {scopeResellersForFilter.map((r) => (
                <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <PeriodFilter value={periodKey} onChange={setPeriodKey} customRange={customRange} onCustomRangeChange={setCustomRange} />

      {/* KPIs principais */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={TrendingUp} label="Prêmio Emitido" value={fmt(totalPremium)} color="primary" />
        <StatCard icon={DollarSign} label="Comissão Calculada" value={fmt(totalCommission)} color="secondary" />
        <StatCard icon={CheckCircle2} label="Comissão Recebida" value={fmt(commissionStatus.received)} color="chart3" />
        <StatCard icon={AlertCircle} label="Comissão Vencida" value={fmt(commissionStatus.overdue)} color="destructive" />
      </div>

      {/* Produção por Vendedor — prêmio + comissão */}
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
                <th className="pb-2 font-medium text-right">Comissão Calc.</th>
                <th className="pb-2 font-medium text-right">Comissão Rec.</th>
                <th className="pb-2 font-medium text-right">% do Total</th>
              </tr>
            </thead>
            <tbody>
              {vendors.length === 0 ? (
                <tr><td colSpan={7} className="py-6 text-center text-muted-foreground text-xs">Nenhum vendedor com fechamentos no período selecionado.</td></tr>
              ) : vendors.map((v) => (
                <tr key={v.email} className="border-b border-border/50 last:border-0">
                  <td className="py-2.5 font-medium">{v.name}</td>
                  <td className="py-2.5 text-muted-foreground">{v.reseller_name}</td>
                  <td className="py-2.5 text-right">{v.count}</td>
                  <td className="py-2.5 text-right font-medium">{fmt(v.premium)}</td>
                  <td className="py-2.5 text-right">{fmt(v.commission)}</td>
                  <td className="py-2.5 text-right text-secondary">{fmt(v.commissionReceived)}</td>
                  <td className="py-2.5 text-right text-muted-foreground">{pct(v.premium, totalPremium)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="text-xs font-semibold border-t-2 border-border">
                <td className="pt-2.5" colSpan={2}>Total</td>
                <td className="pt-2.5 text-right">{vendors.reduce((s, v) => s + v.count, 0)}</td>
                <td className="pt-2.5 text-right">{fmt(totalPremium)}</td>
                <td className="pt-2.5 text-right">{fmt(totalCommission)}</td>
                <td className="pt-2.5 text-right">{fmt(commissionStatus.received)}</td>
                <td className="pt-2.5 text-right">100%</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Produção por Revenda */}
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
                <th className="pb-2 font-medium text-right">% do Total</th>
              </tr>
            </thead>
            <tbody>
              {resellersInScope.length === 0 ? (
                <tr><td colSpan={4} className="py-6 text-center text-muted-foreground text-xs">Nenhuma revenda com fechamentos no período selecionado.</td></tr>
              ) : resellersInScope.map((r) => (
                <tr key={r.id || r.name} className="border-b border-border/50 last:border-0">
                  <td className="py-2.5 font-medium">{r.name}</td>
                  <td className="py-2.5 text-right">{r.count}</td>
                  <td className="py-2.5 text-right font-medium">{fmt(r.premium)}</td>
                  <td className="py-2.5 text-right text-muted-foreground">{pct(r.premium, totalPremium)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fechamentos recentes (somente leitura) */}
      <div className="bg-card border border-border rounded-xl p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-primary" /> Fechamentos recentes
          <span className="text-xs text-muted-foreground font-normal">(somente leitura)</span>
        </h3>
        <div className="overflow-x-auto max-h-[440px]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-card">
              <tr className="text-left text-xs text-muted-foreground border-b border-border">
                <th className="pb-2 pt-1 font-medium">Processo</th>
                <th className="pb-2 pt-1 font-medium">Cliente</th>
                <th className="pb-2 pt-1 font-medium">Seguradora</th>
                <th className="pb-2 pt-1 font-medium">Vendedor</th>
                <th className="pb-2 pt-1 font-medium">Revenda</th>
                <th className="pb-2 pt-1 font-medium text-right">Prêmio Total</th>
                <th className="pb-2 pt-1 font-medium text-right">Comissão</th>
              </tr>
            </thead>
            <tbody>
              {filteredClosings.length === 0 ? (
                <tr><td colSpan={7} className="py-6 text-center text-muted-foreground text-xs">Nenhum fechamento no período selecionado.</td></tr>
              ) : filteredClosings
                .sort((a, b) => new Date(b.base_date || 0) - new Date(a.base_date || 0))
                .slice(0, 30)
                .map((c) => (
                  <tr key={c.id} className="border-b border-border/50 last:border-0">
                    <td className="py-2 text-xs font-mono">{c.process_number || "—"}</td>
                    <td className="py-2 text-xs">{c.client_name || "—"}</td>
                    <td className="py-2 text-xs"><InsurerBadge name={c.closed_insurer} /></td>
                    <td className="py-2 text-xs text-muted-foreground">{c.salesperson_name || "—"}</td>
                    <td className="py-2 text-xs text-muted-foreground">{c.reseller_name || "—"}</td>
                    <td className="py-2 text-xs text-right font-medium">{fmt(c.total_premium || 0)}</td>
                    <td className="py-2 text-xs text-right">{fmt(c.commission_value || 0)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {filteredClosings.length > 30 && (
          <p className="text-xs text-muted-foreground text-center mt-3">Mostrando 30 mais recentes de {filteredClosings.length} fechamentos.</p>
        )}
      </div>
    </div>
  );
}