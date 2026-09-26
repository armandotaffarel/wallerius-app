import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { DollarSign, TrendingUp, Building2, Download, ShieldAlert, Calculator } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { exportToCsv } from "@/lib/exportCsv";
import { policyCommissionValue } from "@/lib/commissionCalc";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { afterReset } from "@/lib/reportsDataFilters";
import { createProductionFilter } from "@/lib/productionEligibility";
import { indexMovementsByPolicy, applyMovementsToPolicies } from "@/lib/policyMovementEnricher";
import SortableTh from "../components/shared/SortableTh";

const RESELLER_RATE = 0.30;
const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d) => {
  if (!d) return "-";
  const iso = typeof d === "string" && d.includes("T") ? d : `${d}T00:00:00`;
  return new Date(iso).toLocaleDateString("pt-BR");
};

export default function Commissions() {
  const { userRole } = useOutletContext();
  const canViewFinancialSummary = userRole === "master";
  const [policies, setPolicies] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [movements, setMovements] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState("desc");

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir(d => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  useEffect(() => {
    if (!canViewFinancialSummary) return;
    setLoading(true);
    Promise.all([
      base44.entities.Policy.list("-created_date", 1000),
      base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 500),
      base44.entities.User.list(),
      base44.entities.PolicyMovement.list("-created_date", 2000).catch(() => []),
    ]).then(([policyData, quoteData, users, movementsData]) => {
      setPolicies(policyData.filter(afterReset));
      setQuotes(quoteData.filter(afterReset));
      setMovements(movementsData || []);
      setUserMap(Object.fromEntries(users.map(u => [u.email, u.nickname || u.display_name || u.full_name])));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [canViewFinancialSummary]);

  // Movimentações pós-emissão indexadas por apólice (endossos, cancelamentos,
  // estornos) — aplicadas sobre comissão e prêmio para refletir ajustes no KPI.
  const movementsByPolicy = useMemo(
    () => indexMovementsByPolicy(movements),
    [movements]
  );
  const countsAsProduction = useMemo(() => createProductionFilter(movements, policies), [movements, policies]);
  const policiesEnriched = useMemo(
    () => applyMovementsToPolicies(policies, movementsByPolicy).filter(countsAsProduction),
    [policies, movementsByPolicy, countsAsProduction]
  );

  // Negócios fechados: apólices emitidas pelo sistema/importadas + processos efetivados diretamente,
  // exatamente o mesmo conjunto de dados exibido na aba Fechamentos. A comissão é sempre recalculada
  // como Prêmio Líquido x % de Comissão, nunca lida de um valor armazenado separadamente.
  // Sobre apólices reais, os deltas de endossos/cancelamentos/estornos já estão
  // aplicados (via `applyMovementsToPolicies`) em `net_premium`, `premium` e
  // `commission_value` — o cálculo de `policyCommissionValue` aqui só recompõe
  // a comissão quando o campo enriquecido não existir (ex.: negociações virtuais).
  const deals = useMemo(() => {
    const resolveName = (email, fallback) => (email && userMap[email]) || fallback || email || "Não atribuído";
    // Evita contar o mesmo negócio duas vezes: se já existe uma apólice com este número de
    // processo, a cotação efetivada correspondente não entra novamente na soma.
    const policyNumbers = new Set(policiesEnriched.map((p) => p.policy_number));

    const fromPolicies = policiesEnriched.map((p) => {
      // Políticas importadas via Excel (prefixos FCH- e LEG-) usam o início de vigência (start_date)
      // como "data de fechamento", já que a planilha trazia essa data e o registro foi importado
      // sem effectuated_at real. Apólices emitidas pelo sistema continuar usando a data de criação.
      const isImportedExcel = /^FCH-|^LEG-/i.test(p.policy_number || "");
      return {
        id: `policy-${p.id}`,
        process_number: p.policy_number,
        client_name: p.client_name,
        insurer: p.insurer,
        insurance_line: p.insurance_line,
        salesperson_name: resolveName(p.salesperson_email, p.salesperson_name),
        net_premium: p.net_premium || p.premium || 0,
        total_premium: p.premium || p.net_premium || 0,
        commission_rate: p.commission_rate || 0,
        closing_date: isImportedExcel ? (p.start_date || p.created_date) : p.created_date,
        // Comissão vigente (já líquida de movimentações) quando existir — senão
        // recalcula pela fórmula padrão Prêmio Líquido × %Comissão.
        commission_vigente: p._has_movements ? Number(p.commission_value || 0) : null,
        is_cancelada: p._has_movements && ["cancelada_por_solicitacao", "cancelada_por_inadimplencia", "encerrada"].includes(p.status),
      };
    });

    const fromQuotes = quotes
      .filter(countsAsProduction)
      .filter((q) => !policyNumbers.has(q.process_number))
      .map((q) => {
        const pl = quoteToPolicyLike(q);
        return {
          id: pl.id,
          process_number: q.process_number,
          client_name: pl.client_name,
          insurer: pl.insurer,
          insurance_line: pl.insurance_line,
          salesperson_name: resolveName(q.salesperson_email, q.salesperson_name),
          net_premium: pl.net_premium,
          total_premium: q.total_premium || q.net_premium || 0,
          commission_rate: pl.commission_rate,
          closing_date: q.effectuated_at || q.updated_date,
          commission_vigente: null,
          is_cancelada: false,
        };
      });

    return [...fromPolicies, ...fromQuotes].map((d) => {
      const commission_value = d.commission_vigente != null ? d.commission_vigente : policyCommissionValue(d);
      return { ...d, commission_value, reseller_value: commission_value * RESELLER_RATE };
    });
  }, [policiesEnriched, quotes, userMap, countsAsProduction]);

  const sortedDeals = [...deals].sort((a, b) => {
    if (!sortKey) return (b.closing_date || "").localeCompare(a.closing_date || "");
    const diff = (a[sortKey] || 0) - (b[sortKey] || 0);
    return sortDir === "asc" ? diff : -diff;
  });

  const totalPremium = deals.reduce((s, d) => s + d.net_premium, 0);
  const totalPremiumGross = deals.reduce((s, d) => s + d.total_premium, 0);
  const totalCommission = deals.reduce((s, d) => s + d.commission_value, 0);
  const totalReseller = deals.reduce((s, d) => s + d.reseller_value, 0);

  const handleExport = () => {
    if (!canViewFinancialSummary) return;
    const rows = sortedDeals.map((d) => ({
      "Processo/Apólice": d.process_number || "",
      "Cliente": d.client_name || "",
      "Seguradora": d.insurer || "",
      "Ramo": d.insurance_line || "",
      "Vendedor": d.salesperson_name || "",
      "Data Fechamento": fmtDate(d.closing_date),
      "Prêmio Líquido": d.net_premium,
      "Prêmio Total": d.total_premium,
      "% Comissão": d.commission_rate,
      "Comissão Líquida": d.commission_value,
      "Revenda (30%)": d.reseller_value,
    }));
    exportToCsv(`comissoes_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  if (!canViewFinancialSummary) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <ShieldAlert className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-heading font-semibold text-foreground">Acesso restrito</h2>
        <p className="text-sm text-muted-foreground mt-1">A aba de Comissões é exclusiva para o gerente master.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Comissões</h1>
          <p className="text-sm text-muted-foreground mt-1">{deals.length} negócio{deals.length === 1 ? "" : "s"} fechado{deals.length === 1 ? "" : "s"}</p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={deals.length === 0}>
          <Download className="h-4 w-4 mr-2" /> Exportar
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { icon: TrendingUp, label: "Prêmio Líquido Total", value: fmt(totalPremium), color: "text-chart-3 bg-chart-3/10" },
          { icon: TrendingUp, label: "Prêmio Total (Bruto)", value: fmt(totalPremiumGross), color: "text-chart-4 bg-chart-4/10" },
          { icon: DollarSign, label: "Comissão Total", value: fmt(totalCommission), color: "text-secondary bg-secondary/10" },
          { icon: Calculator, label: "Negócios Fechados", value: deals.length, color: "text-primary bg-primary/10" },
          { icon: Building2, label: "Revenda Recebe (30%)", value: fmt(totalReseller), color: "text-muted-foreground bg-muted" },
        ].map(k => (
          <div key={k.label} className="bg-card border border-border rounded-xl p-5 flex items-center gap-3 shadow-soft hover:shadow-soft-lg hover:border-primary/30 transition-all">
            <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${k.color}`}>
              <k.icon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-[0.12em] truncate">{k.label}</p>
              <p className="text-xl font-heading font-bold text-foreground truncate">{k.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Fórmula */}
      <div className="bg-card border border-border rounded-xl p-4 flex items-start gap-3 shadow-soft">
        <Calculator className="h-4 w-4 text-primary mt-0.5 shrink-0" />
        <div>
          <p className="text-xs font-semibold text-foreground mb-1">Como calculamos a comissão</p>
          <p className="text-xs text-muted-foreground">
            Os valores abaixo são calculados diretamente a partir dos negócios fechados (mesmos registros da aba Fechamentos):
            <span className="text-foreground font-mono"> Prêmio Líquido × %Comissão</span> = Comissão Líquida →
            <span className="text-secondary font-mono"> × 30%</span> = Valor que fica com a Revenda
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Processo/Apólice</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Cliente</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Seguradora</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Vendedor</th>
                  <th className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">Data Fechamento</th>
                  <SortableTh label="Prêmio Líquido" sortKey="net_premium" activeKey={sortKey} direction={sortDir} onSort={handleSort} align="right" />
                  <SortableTh label="Prêmio Total" sortKey="total_premium" activeKey={sortKey} direction={sortDir} onSort={handleSort} align="right" />
                  <th className="text-center text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">% Comis.</th>
                  <SortableTh label="Comis. Líquida" sortKey="commission_value" activeKey={sortKey} direction={sortDir} onSort={handleSort} align="right" />
                  <SortableTh label="Revenda (30%)" sortKey="reseller_value" activeKey={sortKey} direction={sortDir} onSort={handleSort} align="right" />
                </tr>
              </thead>
              <tbody>
                {sortedDeals.map(d => (
                  <tr key={d.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 text-xs font-mono text-foreground">{d.process_number || "-"}</td>
                    <td className="px-4 py-3 text-sm text-foreground">{d.client_name || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{d.insurer || "-"}</td>
                    <td className="px-4 py-3 text-sm">{d.salesperson_name}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{fmtDate(d.closing_date)}</td>
                    <td className="px-4 py-3 text-sm font-medium text-right">{fmt(d.net_premium)}</td>
                    <td className="px-4 py-3 text-sm font-medium text-right">{fmt(d.total_premium)}</td>
                    <td className="px-4 py-3 text-sm text-center">{d.commission_rate}%</td>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground text-right">{fmt(d.commission_value)}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-secondary text-right">{fmt(d.reseller_value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {deals.length === 0 && <div className="py-12 text-center text-sm text-muted-foreground">Nenhum negócio fechado registrado ainda</div>}
        </div>
      )}
    </div>
  );
}