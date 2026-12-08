import { useEffect, useMemo, useState } from "react";
import { useNavigate, useOutletContext, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { buildSummary, fmtBRL } from "@/lib/postEmission";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getUserDisplayName } from "@/lib/userDisplay";

const STATUS = {
  active: "Ativa", pending: "Aguardando emissão", expired: "Vencida", cancelled: "Cancelada",
  encerrada: "Encerrada", reativada: "Reativada",
  cancelada_por_solicitacao: "Cancelada (solicitação)", cancelada_por_inadimplencia: "Cancelada (inadimplência)"
};
const statusColor = (s) => ({
  active: "text-secondary bg-secondary/10", pending: "text-chart-3 bg-chart-3/10",
  expired: "text-muted-foreground bg-muted", cancelled: "text-destructive bg-destructive/10",
  encerrada: "text-muted-foreground bg-muted", reativada: "text-chart-4 bg-chart-4/10",
  cancelada_por_solicitacao: "text-destructive bg-destructive/10",
  cancelada_por_inadimplencia: "text-destructive bg-destructive/10"
}[s] || "text-muted-foreground bg-muted");

export default function GestaoApolices() {
  const navigate = useNavigate();
  const { userRole } = useOutletContext();
  // Comissão, saldo e repasses são exclusivos do master/admin: operadores,
  // vendedores, revendas e prepostos nunca veem cálculo de comissão.
  const canSeeCommission = ["master", "admin"].includes(userRole);
  // Percentual trabalhado: visível ao time interno (master/admin/backoffice), nunca a vendedor/revenda/preposto.
  const canSeeRate = ["master", "admin", "backoffice"].includes(userRole);
  const [policies, setPolicies] = useState([]);
  const [movements, setMovements] = useState([]);
  const [conciliations, setConciliations] = useState([]);
  const [passThroughs, setPassThroughs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [fInsurer, setFInsurer] = useState("");
  const [fLine, setFLine] = useState("");
  const [fStatus, setFStatus] = useState("");
  const [fConcil, setFConcil] = useState("");
  const [fFechamento, setFFechamento] = useState("");
  const [page, setPage] = useState(1);
  const [quoteClosings, setQuoteClosings] = useState([]);
  const [resellerMap, setResellerMap] = useState({});
  const [userMap, setUserMap] = useState({});
  const [onlyDivergence, setOnlyDivergence] = useState(false);
  const PAGE_SIZE = 10;
  const sliceDate = (iso) => (iso ? String(iso).slice(0, 10) : "");
  const fmtDateBR = (iso) => {
    if (!iso) return "—";
    const d = typeof iso === "string" && iso.includes("T") ? new Date(iso) : new Date(`${iso}T00:00:00`);
    return d.toLocaleDateString("pt-BR");
  };

  const load = async () => {
    setLoading(true);
    const [p, mv, cc, pt, q, res] = await Promise.all([
      base44.entities.Policy.list("-created_date", 500),
      base44.entities.PolicyMovement.list("-created_date", 1000),
      base44.entities.CommissionConciliation.list("-created_date", 1000),
      base44.entities.PassThroughPayment.list("-created_date", 500),
      base44.entities.Quote.filter({ status: "negocio_efetivado" }, "-updated_date", 1000),
      base44.entities.Reseller.list("-created_date", 200)
    ]);
    let um = {};
    try {
      const usersRes = await base44.functions.invoke("listAllUsersBasic", {});
      (usersRes?.data?.users || []).forEach((u) => { um[u.email] = u.nickname || u.display_name || u.full_name; });
    } catch {}
    setPolicies(p || []);
    setMovements(mv || []);
    setConciliations(cc || []);
    setPassThroughs(pt || []);
    setQuoteClosings(q || []);
    setResellerMap(Object.fromEntries((res || []).map((r) => [r.id, r.name])));
    setUserMap(um);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const insurers = useMemo(() => [...new Set(policies.map((p) => p.insurer).filter(Boolean))], [policies]);
  const lines = useMemo(() => [...new Set(policies.map((p) => p.insurance_line).filter(Boolean))], [policies]);

  const resolveName = (email, fallback) => (email && userMap[email]) || fallback || email || "—";

  // Resolução robusta do nome da revenda: prioriza o reseller_id principal;
  // se ele não apontar para uma revenda válida (ex.: "TODAS", valor antigo ou
  // emissão direta sem revenda), cai para os campos de preposto (Preposto 1
  // e Preposto 2) — que foram cadastrados no fechamento justamente para
  // preservar a revenda responsável pela produção.
  const resolveResellerName = (q, virtualPolicy) => {
    const mainId = (virtualPolicy ? virtualPolicy.reseller_id : q.reseller_id);
    if (mainId && resellerMap[mainId]) return resellerMap[mainId];
    if (q.preposto1_revenda_id && resellerMap[q.preposto1_revenda_id]) return resellerMap[q.preposto1_revenda_id];
    if (q.preposto2_revenda_id && resellerMap[q.preposto2_revenda_id]) return resellerMap[q.preposto2_revenda_id];
    if (q.preposto1_revenda_name) return q.preposto1_revenda_name;
    if (q.preposto2_revenda_name) return q.preposto2_revenda_name;
    return "—";
  };

  const rows = useMemo(() => {
    const realRows = policies.map((p) => {
      const mv = movements.filter((m) => m.policy_id === p.id && !m.is_canceled);
      const cc = conciliations.filter((c) => c.policy_id === p.id);
      const pt = passThroughs.filter((t) => t.policy_id === p.id);
      const s = buildSummary(p, mv, [], cc, pt);
      const divergencia = cc.some((c) => ["divergencia_valor", "apolice_nao_identificada", "possivel_estorno", "aguardando_conferencia"].includes(c.status) && !c.approved);
      return {
        p, summary: s, divergencia, _v: false,
        vendedorName: resolveName(p.salesperson_email, p.salesperson_name),
        resellerName: resellerMap[p.reseller_id] || "—",
        fechamentoDate: sliceDate(p.created_date),
      };
    });
    // Negócios efetivados que ainda não viraram apólice — entram no total de produção
    // (alinhando com a página de Comissões) enquanto aguardam emissão.
    const policyNumbers = new Set(policies.map((p) => p.policy_number));
    const virtualRows = quoteClosings
      .filter((q) => !policyNumbers.has(q.process_number))
      .map((q) => {
        const virtualPolicy = {
          id: `quote-${q.id}`,
          policy_number: q.process_number,
          client_name: q.client_name,
          insurer: q.closed_insurer || q.insurer || "—",
          insurance_line: q.type,
          net_premium: q.net_premium || q.premium_estimate || 0,
          premium: q.total_premium || q.net_premium || 0,
          commission_rate: q.commission_rate_worked || 0,
          salesperson_email: q.salesperson_email,
          salesperson_name: q.salesperson_name,
          reseller_id: q.reseller_id,
          status: "pending",
          start_date: q.closing_coverage_start || q.effectuated_at,
        };
        return {
          p: virtualPolicy,
          summary: buildSummary(virtualPolicy, [], [], [], []),
          divergencia: false,
          _v: true,
          vendedorName: resolveName(q.salesperson_email, q.salesperson_name),
          resellerName: resolveResellerName(q, virtualPolicy),
          fechamentoDate: sliceDate(q.effectuated_at),
        };
      });
    return [...realRows, ...virtualRows];
  }, [policies, movements, conciliations, passThroughs, quoteClosings, resellerMap, userMap]);

  const filtered = rows.filter(({ p, summary, divergencia, fechamentoDate }) => {
    if (search && !(`${p.policy_number} ${p.client_name} ${p.salesperson_name || p.salesperson_email}`.toLowerCase().includes(search.toLowerCase()))) return false;
    if (fInsurer && p.insurer !== fInsurer) return false;
    if (fLine && p.insurance_line !== fLine) return false;
    if (fStatus && summary.status_apolice !== fStatus) return false;
    if (fFechamento && fechamentoDate !== fFechamento) return false;
    if (fConcil === "divergencia" && !divergencia) return false;
    if (fConcil === "nao_conciliado" && summary.comissao_recebida > 0) return false;
    if (fConcil === "parcial" && summary.saldo_a_receber <= 0) return false;
    if (fConcil === "conciliado" && summary.saldo_a_receber > 0) return false;
    if (onlyDivergence && !divergencia) return false;
    return true;
  });

  // Paginação — exibe menos itens por página para facilitar a leitura.
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  // Totais dos KPIs refletem SOMENTE as apólices exibidas na página atual,
  // para que os números dos cartões correspondam exatamente ao somatório
  // visível na coluna da tabela (e ao rodapé de totais por coluna).
  const pageTotals = paginated.reduce((acc, r) => {
    acc.premio_original += r.summary.premio_original;
    acc.premio_vigente += r.summary.premio_vigente;
    acc.comissao_original += r.summary.comissao_original;
    acc.comissao_atualizada += r.summary.comissao_prevista_atualizada;
    acc.comissao_recebida += r.summary.comissao_recebida;
    acc.comissao_estornada += r.summary.comissao_estornada;
    acc.repasse_liberado += r.summary.repasse_liberado;
    acc.repasse_pago += r.summary.repasse_pago;
    acc.saldo_a_receber += r.summary.saldo_a_receber;
    return acc;
  }, { premio_original: 0, premio_vigente: 0, comissao_original: 0, comissao_atualizada: 0, comissao_recebida: 0, comissao_estornada: 0, repasse_liberado: 0, repasse_pago: 0, saldo_a_receber: 0 });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Gestão de Apólices</h1>
        <p className="text-sm text-muted-foreground mt-1">Central de Produção e Gestão de Apólices — valores originais preservados, ajustes por movimentações.</p>
      </div>

      <div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <KPI label="Prêmio original" value={fmtBRL(pageTotals.premio_original)} />
          <KPI label="Prêmio vigente atualizado" value={fmtBRL(pageTotals.premio_vigente)} />
          {canSeeCommission && (
            <>
              <KPI label="Comissão original" value={fmtBRL(pageTotals.comissao_original)} />
              <KPI label="Comissão atualizada" value={fmtBRL(pageTotals.comissao_atualizada)} />
              <KPI label="Comissão recebida" value={fmtBRL(pageTotals.comissao_recebida)} />
              <KPI label="Saldo a receber (geral)" value={fmtBRL(pageTotals.saldo_a_receber)} />
              <KPI label="Repasse liberado" value={fmtBRL(pageTotals.repasse_liberado)} />
              <KPI label="Repasse pago" value={fmtBRL(pageTotals.repasse_pago)} />
            </>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground mt-1">
          Totais dos {paginated.length} registros exibidos nesta página · {filtered.length} apólice(s) no filtro atual · {totalPages} página(s).
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar por apólice, cliente, vendedor..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
        <Select value={fInsurer} onValueChange={(v) => setFInsurer(v === "all" ? "" : v)}>
          <SelectTrigger className="w-40 bg-muted/50 text-xs"><SelectValue placeholder="Seguradora" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Todas seguradoras</SelectItem>{insurers.map((i) => <SelectItem key={i} value={i}>{i}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={fLine} onValueChange={(v) => setFLine(v === "all" ? "" : v)}>
          <SelectTrigger className="w-36 bg-muted/50 text-xs"><SelectValue placeholder="Ramo" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Todos ramos</SelectItem>{lines.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={fStatus} onValueChange={(v) => setFStatus(v === "all" ? "" : v)}>
          <SelectTrigger className="w-44 bg-muted/50 text-xs"><SelectValue placeholder="Status da apólice" /></SelectTrigger>
          <SelectContent><SelectItem value="all">Todos status</SelectItem>{Object.entries(STATUS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
        </Select>
        {canSeeCommission && (
          <>
            <Select value={fConcil} onValueChange={(v) => setFConcil(v === "all" ? "" : v)}>
              <SelectTrigger className="w-44 bg-muted/50 text-xs"><SelectValue placeholder="Conciliação" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="conciliado">Conciliado</SelectItem>
                <SelectItem value="parcial">Parcial</SelectItem>
                <SelectItem value="nao_conciliado">Não conciliado</SelectItem>
                <SelectItem value="divergencia">Com divergência</SelectItem>
              </SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" checked={onlyDivergence} onChange={(e) => setOnlyDivergence(e.target.checked)} />
              Apenas divergências
            </label>
          </>
        )}
      </div>

      {fFechamento && (
        <div className="inline-flex items-center gap-2 text-xs bg-primary/10 text-primary border border-primary/20 rounded-full px-3 py-1">
          Filtro de fechamento: {fmtDateBR(fFechamento)}
          <button type="button" onClick={() => setFFechamento("")} className="ml-1 text-primary/70 hover:text-primary">✕</button>
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm whitespace-nowrap">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-[11px] text-muted-foreground uppercase tracking-wider">
                  <th className="text-left py-2.5 px-3">Apólice</th>
                  <th className="text-left py-2.5 px-3">Cliente</th>
                  <th className="text-left py-2.5 px-3">Seguradora</th>
                  <th className="text-left py-2.5 px-3">Vendedor</th>
                  <th className="text-left py-2.5 px-3">Revenda</th>
                  <th className="text-left py-2.5 px-3">Ramo</th>
                  <th className="text-left py-2.5 px-3">Status</th>
                  <th className="text-left py-2.5 px-3">Fechamento</th>
                  <th className="text-right py-2.5 px-3">Prêmio orig.</th>
                  <th className="text-right py-2.5 px-3">Prêmio vig.</th>
                  {canSeeRate && <th className="text-right py-2.5 px-3">% Com.</th>}
                  {canSeeCommission && (
                    <>
                      <th className="text-right py-2.5 px-3">Comissão orig.</th>
                      <th className="text-right py-2.5 px-3">Comissão atual.</th>
                      <th className="text-right py-2.5 px-3">Recebida</th>
                      <th className="text-right py-2.5 px-3">Estornada</th>
                      <th className="text-right py-2.5 px-3">Saldo</th>
                      <th className="text-right py-2.5 px-3">Rep. liberado</th>
                      <th className="text-right py-2.5 px-3">Rep. pago</th>
                      <th className="text-left py-2.5 px-3">Concil.</th>
                    </>
                  )}
                  <th className="py-2.5 px-3"></th>
                </tr>
              </thead>
              <tbody>
                {paginated.map(({ p, summary, divergencia, _v, vendedorName, resellerName, fechamentoDate }) => (
                  <tr key={p.id} className={`border-b border-border/40 hover:bg-muted/20 ${_v ? "cursor-pointer bg-chart-3/5" : "cursor-pointer"}`} onClick={() => navigate(_v ? "/closings" : `/gestao-apolices/${p.id}`)}>
                    <td className="py-2.5 px-3 font-medium text-foreground">{p.policy_number || "—"}</td>
                    <td className="py-2.5 px-3">{p.client_name}</td>
                    <td className="py-2.5 px-3 text-xs">{p.insurer}</td>
                    <td className="py-2.5 px-3 text-xs">{vendedorName}</td>
                    <td className="py-2.5 px-3 text-xs">{resellerName}</td>
                    <td className="py-2.5 px-3 text-xs">{p.insurance_line}</td>
                    <td className="py-2.5 px-3"><span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusColor(summary.status_apolice)}`}>{STATUS[summary.status_apolice] || summary.status_apolice}</span></td>
                    <td className="py-2.5 px-3">
                      <button type="button" onClick={(e) => { e.stopPropagation(); setFFechamento((prev) => (prev === fechamentoDate ? "" : fechamentoDate)); }} className={`text-xs hover:underline whitespace-nowrap ${fFechamento === fechamentoDate && fechamentoDate ? "text-primary font-semibold" : "text-muted-foreground"}`} title={fFechamento === fechamentoDate && fechamentoDate ? "Remover filtro por data" : "Filtrar por esta data de fechamento"}>
                        {fmtDateBR(fechamentoDate)}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right">{fmtBRL(summary.premio_original)}</td>
                    <td className="py-2.5 px-3 text-right">{fmtBRL(summary.premio_vigente)}</td>
                    {canSeeRate && <td className="py-2.5 px-3 text-right text-muted-foreground">{p.commission_rate ? `${p.commission_rate}%` : "—"}</td>}
                    {canSeeCommission && (
                      <>
                        <td className="py-2.5 px-3 text-right">{fmtBRL(summary.comissao_original)}</td>
                        <td className="py-2.5 px-3 text-right">{fmtBRL(summary.comissao_prevista_atualizada)}</td>
                        <td className="py-2.5 px-3 text-right text-secondary">{fmtBRL(summary.comissao_recebida)}</td>
                        <td className="py-2.5 px-3 text-right text-destructive">{fmtBRL(summary.comissao_estornada)}</td>
                        <td className="py-2.5 px-3 text-right">{fmtBRL(summary.saldo_a_receber)}</td>
                        <td className="py-2.5 px-3 text-right">{fmtBRL(summary.repasse_liberado)}</td>
                        <td className="py-2.5 px-3 text-right">{fmtBRL(summary.repasse_pago)}</td>
                        <td className="py-2.5 px-3 text-xs">{divergencia ? <span className="text-destructive font-semibold">Divergência</span> : (summary.comissao_recebida > 0 && summary.saldo_a_receber <= 0 ? <span className="text-secondary">Conciliado</span> : "—")}</td>
                      </>
                    )}
                    <td className="py-2.5 px-3 text-right"><ChevronRight className="h-4 w-4 text-muted-foreground" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs">
            <span className="text-muted-foreground">{filtered.length} apólice(s) · Página {safePage} de {totalPages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setPage(safePage - 1)} disabled={safePage <= 1}>Anterior</Button>
              <Button size="sm" variant="outline" onClick={() => setPage(safePage + 1)} disabled={safePage >= totalPages}>Próxima</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const KPI = ({ label, value }) => (
  <div className="bg-muted/30 border border-border rounded-xl p-3">
    <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{label}</p>
    <p className="text-base font-heading font-bold text-foreground mt-0.5">{value}</p>
  </div>
);