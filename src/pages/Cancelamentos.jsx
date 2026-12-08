import { useEffect, useMemo, useState } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { fmtBRL, originalCommission, originalNetPremium } from "@/lib/postEmission";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Ban, ChevronRight } from "lucide-react";
import { formatDateOnlyBR } from "@/lib/dateFormat";
import { getPolicyRecord } from "@/lib/policyRecord";
import StoredDocumentLink from "@/components/shared/StoredDocumentLink";

const CANCEL_TYPES = ["cancelamento_solicitado", "cancelamento_inadimplencia"];
const CANCEL_LABEL = { cancelamento_solicitado: "Solicitação", cancelamento_inadimplencia: "Inadimplência" };

const KPI = ({ label, value, tone }) => (
  <div className="bg-card border border-border rounded-xl p-4">
    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
    <p className={`text-lg font-heading font-bold mt-1 ${tone || "text-foreground"}`}>{value}</p>
  </div>
);

export default function Cancelamentos() {
  const { user, userRole } = useOutletContext();
  const canSeeValues = userRole === "master";
  const navigate = useNavigate();
  const [movements, setMovements] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [fInsurer, setFInsurer] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const load = async () => {
    setLoading(true);
    const [mv, pol] = await Promise.all([
      base44.entities.PolicyMovement.list("-created_date", 1000),
      base44.entities.Policy.list("-created_date", 500),
    ]);
    const cancellations = (mv || []).filter((m) => CANCEL_TYPES.includes(m.type) && !m.is_canceled);
    const quotePolicyIds = [...new Set(cancellations.map(m => m.policy_id).filter(id => id?.startsWith("quote-")))];
    const quotePolicies = await Promise.all(quotePolicyIds.map(getPolicyRecord));
    setMovements(cancellations);
    setPolicies([...(pol || []), ...quotePolicies]);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const policyMap = useMemo(() => Object.fromEntries(policies.map((p) => [p.id, p])), [policies]);
  const insurers = useMemo(() => [...new Set(movements.map((m) => m.insurer).filter(Boolean))], [movements]);

  const rows = useMemo(() => movements.map((m) => {
    const p = policyMap[m.policy_id] || {};
    return {
      m,
      policyId: m.policy_id,
      apolice: m.policy_number || p.policy_number || "—",
      cliente: m.client_name || p.client_name || "—",
      seguradora: m.insurer || p.insurer || "—",
      ramo: m.insurance_line || p.insurance_line || "—",
      vendedor: m.salesperson_name || p.salesperson_name || m.salesperson_email || "—",
      data: m.effect_date || m.record_date || "",
      tipo: CANCEL_LABEL[m.type] || m.type,
      paid: m.cancel_paid_installments ?? null,
      total: m.cancel_total_installments ?? null,
      premioOriginal: originalNetPremium(p),
      comissaoOriginal: originalCommission(p),
      comissaoRetida: m.commission_retained ?? null,
      comissaoCancelada: m.commission_returned ?? Math.abs(m.commission_delta || 0),
      premiumDelta: m.premium_delta || 0,
    };
  }), [movements, policyMap]);

  const filtered = rows.filter((r) => {
    if (search && !(`${r.apolice} ${r.cliente} ${r.vendedor}`.toLowerCase().includes(search.toLowerCase()))) return false;
    if (fInsurer && r.seguradora !== fInsurer) return false;
    if (from && r.data && r.data.slice(0, 10) < from) return false;
    if (to && r.data && r.data.slice(0, 10) > to) return false;
    return true;
  });

  const kpis = filtered.reduce((acc, r) => {
    acc.count += 1;
    acc.premio += r.premioOriginal;
    acc.comissaoOriginal += r.comissaoOriginal;
    acc.retida += (r.comissaoRetida ?? 0);
    acc.cancelada += r.comissaoCancelada;
    acc.parcelsPaid += (r.paid ?? 0);
    return acc;
  }, { count: 0, premio: 0, comissaoOriginal: 0, retida: 0, cancelada: 0, parcelsPaid: 0 });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground flex items-center gap-2">
          <Ban className="h-5 w-5 text-destructive" /> Cancelamentos
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Apólices canceladas — parcelas pagas, comissão retida (paga) e comissão devolvida. Valores originais preservados.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <KPI label="Cancelamentos" value={kpis.count} />
        {canSeeValues && <KPI label="Prêmio original" value={fmtBRL(kpis.premio)} />}
        {canSeeValues && <KPI label="Comissão original" value={fmtBRL(kpis.comissaoOriginal)} />}
        {canSeeValues && <KPI label="Comissão retida (paga)" value={fmtBRL(kpis.retida)} tone="text-secondary" />}
        {canSeeValues && <KPI label="Comissão cancelada" value={fmtBRL(kpis.cancelada)} tone="text-destructive" />}
        <KPI label="Parcelas pagas" value={kpis.parcelsPaid} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por apólice, cliente ou vendedor..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
        <Select value={fInsurer} onValueChange={(v) => setFInsurer(v === "all" ? "" : v)}>
          <SelectTrigger className="w-44 bg-muted/50 text-sm"><SelectValue placeholder="Seguradora" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as seguradoras</SelectItem>
            {insurers.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground whitespace-nowrap">Cancelamento:</span>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-36 bg-muted/50 text-sm" />
          <span className="text-xs text-muted-foreground">até</span>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-36 bg-muted/50 text-sm" />
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <Ban className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhum cancelamento registrado ainda.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-[11px] text-muted-foreground uppercase tracking-wider">
                  <th className="text-left py-2.5 px-3">Apólice</th>
                  <th className="text-left py-2.5 px-3">Cliente</th>
                  <th className="text-left py-2.5 px-3">Seguradora</th>
                  <th className="text-left py-2.5 px-3">Ramo</th>
                  <th className="text-left py-2.5 px-3">Vendedor</th>
                  <th className="text-left py-2.5 px-3">Data</th>
                  <th className="text-left py-2.5 px-3">Tipo</th>
                  <th className="text-center py-2.5 px-3">Parcelas</th>
                  {canSeeValues && <th className="text-right py-2.5 px-3">Prêmio orig.</th>}
                  {canSeeValues && <th className="text-right py-2.5 px-3">Comissão orig.</th>}
                  {canSeeValues && <th className="text-right py-2.5 px-3">Retida (paga)</th>}
                  {canSeeValues && <th className="text-right py-2.5 px-3">Cancelada</th>}
                  <th className="py-2.5 px-3">Apólice cancelada</th>
                  <th className="py-2.5 px-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.m.id} className="border-b border-border/40 hover:bg-muted/20 cursor-pointer" onClick={() => r.policyId && navigate(`/gestao-apolices/${r.policyId}`)}>
                    <td className="py-2.5 px-3 font-medium text-foreground">{r.apolice}</td>
                    <td className="py-2.5 px-3">{r.cliente}</td>
                    <td className="py-2.5 px-3 text-xs">{r.seguradora}</td>
                    <td className="py-2.5 px-3 text-xs">{r.ramo}</td>
                    <td className="py-2.5 px-3 text-xs">{r.vendedor}</td>
                    <td className="py-2.5 px-3 text-xs">{r.data ? formatDateOnlyBR(r.data) : "—"}</td>
                    <td className="py-2.5 px-3 text-xs">{r.tipo}</td>
                    <td className="py-2.5 px-3 text-xs text-center">
                      {r.paid != null && r.total != null ? `${r.paid}/${r.total}` : "—"}
                    </td>
                    {canSeeValues && <td className="py-2.5 px-3 text-right">{fmtBRL(r.premioOriginal)}</td>}
                    {canSeeValues && <td className="py-2.5 px-3 text-right">{fmtBRL(r.comissaoOriginal)}</td>}
                    {canSeeValues && <td className="py-2.5 px-3 text-right text-secondary">{r.comissaoRetida != null ? fmtBRL(r.comissaoRetida) : "—"}</td>}
                    {canSeeValues && <td className="py-2.5 px-3 text-right text-destructive">{fmtBRL(r.comissaoCancelada)}</td>}
                    <td className="py-2.5 px-3 text-xs"><StoredDocumentLink uri={r.m.document_url} /></td>
                    <td className="py-2.5 px-3 text-right"><ChevronRight className="h-4 w-4 text-muted-foreground" /></td>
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