import { useState, useEffect, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ArrowLeft, Phone, Mail, Building2, Target, TrendingUp, FileText, CheckCircle2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import Avatar from "@/components/central/Avatar";
import StatusPill from "@/components/central/StatusPill";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  loadSalesCentralBase,
  fetchVendedores,
  computeVendedorMetrics,
  fmtBRL,
} from "@/lib/salesCentralData";
import ProfileSummaryTab from "@/components/central/ProfileSummaryTab";

export default function SalespersonProfile() {
  const { email } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [base, setBase] = useState(null);
  const [vendedor, setVendedor] = useState(null);
  const [tab, setTab] = useState("resumo");

  useEffect(() => {
    (async () => {
      try {
        const [b, vends] = await Promise.all([loadSalesCentralBase(), fetchVendedores()]);
        setBase(b);
        const decoded = decodeURIComponent(email);
        setVendedor(vends.find((v) => v.email === decoded) || { email: decoded, full_name: decoded });
      } finally {
        setLoading(false);
      }
    })();
  }, [email]);

  const nowMonth = useMemo(() => `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, "0")}`, []);
  const metric = useMemo(() => (base && vendedor ? computeVendedorMetrics(base, vendedor, nowMonth) : null), [base, vendedor, nowMonth]);

  const opps = useMemo(() => (base ? base.opportunities.filter((o) => o.salesperson_email === vendedor?.email) : []), [base, vendedor]);
  const tasks = useMemo(() => (base ? base.tasks.filter((t) => t.assignee_email === vendedor?.email) : []), [base, vendedor]);
  const clients = useMemo(() => (base ? base.clients.filter((c) => c.salesperson_email === vendedor?.email) : []), [base, vendedor]);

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

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="resumo">Resumo</TabsTrigger>
        </TabsList>
        <TabsContent value="resumo" className="mt-4">
          <ProfileSummaryTab vendedor={vendedor} base={base} metric={metric} opps={opps} tasks={tasks} clients={clients} />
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