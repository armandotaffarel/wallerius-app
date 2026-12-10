import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate, useOutletContext, Navigate } from "react-router-dom";
import { ArrowLeft, Phone, Mail, Building2, Target, TrendingUp, FileText, CheckCircle2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import Avatar from "@/components/central/Avatar";
import StatusPill from "@/components/central/StatusPill";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  fetchVendedores,
  computeVendedorMetrics,
  fmtBRL,
} from "@/lib/salesCentralData";
import { quoteToPolicyLike } from "@/lib/quoteToPolicyLike";
import { createProductionFilter } from "@/lib/productionEligibility";
import {
  indexMovementsByPolicy,
  applyMovementsToPolicies,
} from "@/lib/policyMovementEnricher";
import ProfileSummaryTab from "@/components/central/ProfileSummaryTab";

// Carrega apenas os dados do vendedor específico (leve — filtra no servidor, sem carregar tudo).
async function loadVendedorBase(email) {
  // O vendedor pode participar do processo como vendedor, preposto ou Preposto 1/2.
  // Todas as formas de vínculo entram na carga — antes só o e-mail de vendedor era
  // consultado e o perfil de um preposto abria sem nenhuma produção.
  const vinculos = [
    { salesperson_email: email },
    { preposto_email: email },
    { preposto1_vendedor_email: email },
    { preposto2_vendedor_email: email },
  ];
  const [policiesRaw, quotesRaw, clientsRaw, tasksRaw, opportunitiesRaw, goalsRaw, resellersRaw] =
    await Promise.all([
      base44.entities.Policy.filter({ $or: vinculos }, "-created_date", 500).catch(() => []),
      base44.entities.Quote.filter({ $or: vinculos }, "-created_date", 500).catch(() => []),
      base44.entities.Client.filter({ salesperson_email: email }, "-created_date", 500).catch(() => []),
      base44.entities.Task.filter({ assignee_email: email }, "-created_date", 500).catch(() => []),
      base44.entities.CRMOpportunity.filter({ salesperson_email: email }, "-created_date", 500).catch(() => []),
      base44.entities.Goal.list("-created_date", 100).catch(() => []),
      base44.entities.Reseller.list("name", 200).catch(() => []),
    ]);

  const effectuatedAsPolicies = quotesRaw
    .filter((q) => q.status === "negocio_efetivado")
    .map(quoteToPolicyLike);
  const mergedPolicies = [...policiesRaw, ...effectuatedAsPolicies];
  const policyIds = mergedPolicies.map(p => p.id);
  const quoteIds = quotesRaw.map(q => q.id);
  const movements = policyIds.length || quoteIds.length
    ? await base44.entities.PolicyMovement.filter({ $or: [{ policy_id: { $in: policyIds } }, { quote_id: { $in: quoteIds } }] }, "-created_date", 3000)
    : [];

  return {
    policies: mergedPolicies.filter(createProductionFilter(movements, policiesRaw)),
    quotes: quotesRaw,
    movements,
    clients: clientsRaw,
    tasks: tasksRaw,
    opportunities: opportunitiesRaw,
    goals: goalsRaw,
    resellers: resellersRaw,
  };
}

export default function SalespersonProfile() {
  const { email } = useParams();
  const navigate = useNavigate();
  const { userRole, user } = useOutletContext();
  // Revenda tem as mesmas restrições de um vendedor (inclui esconder comissão).
  const isVendedor = ["vendedor", "preposto", "revenda"].includes(userRole);
  // Vendedor, revenda e preposto só abrem o próprio perfil: um e-mail de colega
  // digitado direto na URL é trocado pelo próprio antes de qualquer carga.
  const selfOnly = ["vendedor", "revenda", "preposto"].includes(userRole);
  const urlEmail = (() => { try { return decodeURIComponent(email || ""); } catch { return ""; } })();
  const targetEmail = selfOnly ? (user?.email || "") : urlEmail;
  const mismatch = selfOnly && urlEmail !== targetEmail;
  const [loading, setLoading] = useState(true);
  const [base, setBase] = useState(null);
  const [vendedor, setVendedor] = useState(null);

  useEffect(() => {
    if (mismatch) return;
    let cancelled = false;
    (async () => {
      try {
        const [vends, b] = await Promise.all([fetchVendedores(), loadVendedorBase(targetEmail)]);
        if (cancelled) return;
        setBase(b);
        setVendedor(vends.find((v) => v.email === targetEmail) || { email: targetEmail, full_name: targetEmail });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [targetEmail, mismatch]);

  const nowMonth = useMemo(() => `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`, []);
  const metric = useMemo(() => (base && vendedor ? computeVendedorMetrics(base, vendedor, nowMonth) : null), [base, vendedor, nowMonth]);

  const opps = useMemo(() => (base ? base.opportunities : []), [base]);
  const tasks = useMemo(() => (base ? base.tasks : []), [base]);
  const clients = useMemo(() => (base ? base.clients : []), [base]);

  // Endereço de colega digitado direto: redireciona para o próprio perfil.
  if (mismatch) {
    return <Navigate to={`/central-vendedores/vendedor/${encodeURIComponent(targetEmail)}`} replace />;
  }

  if (loading || !base) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" /></div>;
  }

  const name = vendedor?.nickname || vendedor?.full_name || vendedor?.email;
  const reseller = base.resellers.find((r) => r.id === vendedor?.reseller_id);

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-[1600px] mx-auto">
      <button onClick={() => navigate("/central-vendedores")} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Central de Vendedores
      </button>

      {/* Header do perfil */}
      <div className="bg-card border border-border rounded-xl shadow-soft p-4">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <Avatar name={name} email={vendedor?.email} size={64} />
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-heading font-semibold">{name}</h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1 text-sm text-muted-foreground">
              {vendedor?.email && <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" /> {vendedor.email}</span>}
              {reseller && <span className="flex items-center gap-1"><Building2 className="h-3.5 w-3.5" /> {reseller.name}</span>}
              {metric && <StatusPill status={metric.status} />}
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:w-auto w-full">
            <ProfileStat icon={Target} label="Meta do Mês" value={fmtBRL(metric?.goalValue || 0)} />
            <ProfileStat icon={TrendingUp} label="Realizado" value={fmtBRL(metric?.premium || 0)} sub={`${metric?.achievement || 0}%`} />
            <ProfileStat icon={FileText} label="Cotações Abertas" value={String(metric?.openQuotes || 0)} />
            <ProfileStat icon={CheckCircle2} label="Clientes" value={String(clients.length)} />
          </div>
        </div>
      </div>

      <Tabs value="resumo">
        <TabsList>
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
        </TabsList>
        <TabsContent value="resumo" className="mt-4">
          <ProfileSummaryTab vendedor={vendedor} base={base} metric={metric} opps={opps} tasks={tasks} clients={clients} isVendedor={isVendedor} canSeeCommission={userRole === "master"} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProfileStat({ icon: Icon, label, value, sub }) {
  return (
    <div className="bg-muted/30 rounded-lg p-2.5 text-center">
      <Icon className="h-4 w-4 text-muted-foreground mx-auto mb-1" />
      <p className="text-sm font-heading font-semibold">{value}</p>
      <p className="text-[10px] text-muted-foreground">{label}{sub ? ` · ${sub}` : ""}</p>
    </div>
  );
}