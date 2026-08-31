import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Download, XCircle, RotateCcw, ChevronRight, Phone, Mail, Percent, TrendingDown, CircleDollarSign, Clock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { exportToCsv } from "@/lib/exportCsv";
import { getUserDisplayName } from "@/lib/userDisplay";
import NewWalletRenewalDialog from "@/components/quotes/NewWalletRenewalDialog";

const fmt = (v) => (v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "R$ 0,00");

function parseLocalDate(s) {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

// Aba "Renovações Perdidas": lista as APÓLICES que venceram e não foram renovadas
// (sem apólice sucessora ativa para o mesmo cliente + ramo), para que a equipe
// recontate o cliente e tente recuperar o negócio abrindo uma nova renovação de carteira.
export default function LostRenewalsTab({ user, userRole }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [policies, setPolicies] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [vendedorEmail, setVendedorEmail] = useState("");
  const [vendedores, setVendedores] = useState([]);
  const [renewalOpen, setRenewalOpen] = useState(false);
  const [prefill, setPrefill] = useState(null);

  const isOperator = userRole === "master" || userRole === "backoffice";
  const isSeller = userRole === "vendedor" || userRole === "preposto";
  const isMine = (p) => !!user?.email && p.salesperson_email === user.email;

  const load = async () => {
    setLoading(true);
    try {
      const [pol, cls] = await Promise.all([
        base44.entities.Policy.list("-end_date", 500),
        base44.entities.Client.list("-name", 300),
      ]);
      setPolicies(pol || []);
      setClients(cls || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  useEffect(() => {
    const unsubscribe = base44.entities.Policy.subscribe(() => { load(); });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!isOperator) return;
    base44.functions.invoke("listUsersByRole", { role: "vendedor" })
      .then((res) => setVendedores(res.data?.users || []))
      .catch(() => {});
  }, [isOperator]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Apólices ativas (vigência em andamento) — usadas para identificar sucessoras
  const activePolicies = policies.filter((p) => {
    const end = parseLocalDate(p.end_date);
    return p.status === "active" && end && end >= today;
  });

  // Apólice perdida = vencida (end_date < hoje ou status expirado/cancelado) e sem
  // sucessora ativa para o mesmo cliente + ramo.
  const lostPolicies = policies.filter((p) => {
    const end = parseLocalDate(p.end_date);
    const expired = (end && end < today) || p.status === "expired" || p.status?.startsWith("cancelada");
    if (!expired) return false;
    const hasSuccessor = activePolicies.some((a) =>
      a.client_id && a.client_id === p.client_id &&
      (a.insurance_line || "") === (p.insurance_line || "") &&
      a.id !== p.id
    );
    return !hasSuccessor;
  });

  const cpfByClient = (id) => clients.find((c) => c.id === id)?.cpf_cnpj || "";

  const term = search.trim().toLowerCase();
  const filtered = lostPolicies
    .filter((p) => {
      if (isSeller && !isMine(p)) return false;
      if (vendedorEmail && p.salesperson_email !== vendedorEmail) return false;
      if (!term) return true;
      return [p.policy_number, p.client_name, p.insurer, p.insurance_line, p.salesperson_name, p.salesperson_email]
        .some((v) => v && v.toLowerCase().includes(term));
    })
    .sort((a, b) => parseLocalDate(b.end_date) - parseLocalDate(a.end_date));

  const totalPerdidas = filtered.length;
  const premioPerdido = filtered.reduce((s, p) => s + (p.premium || 0), 0);
  const premioMedio = totalPerdidas > 0 ? premioPerdido / totalPerdidas : 0;
  const totalAvaliado = activePolicies.length + lostPolicies.length;
  const taxaPerda = totalAvaliado > 0 ? Math.round((lostPolicies.length / totalAvaliado) * 100) : null;

  const handleStartRecontact = (p) => {
    setPrefill({
      type: p.insurance_line || "",
      client_id: p.client_id || "",
      client_name: p.client_name || "",
      client_cpf_cnpj: cpfByClient(p.client_id) || "",
      salesperson_email: p.salesperson_email || "",
      prior_policy_number: p.policy_number || "",
      prior_insurer: p.insurer || "",
      prior_coverage_start: (p.start_date || "").slice(0, 10),
      prior_coverage_end: (p.end_date || "").slice(0, 10),
      prior_premium: p.premium || 0,
    });
    setRenewalOpen(true);
  };

  const handleCreated = async (data) => {
    try {
      const res = await base44.functions.invoke("quoteProcessAction", { action: "create", ...data });
      if (res.data?.quote) {
        toast({ title: "Renovação criada", description: `Processo ${res.data.quote.process_number || ""} aberto para recontato.` });
        setRenewalOpen(false);
        setPrefill(null);
        navigate(`/quote-process?id=${res.data.quote.id}`);
      }
    } catch (e) {
      toast({ title: "Erro ao criar renovação", description: e.message || "Tente novamente.", variant: "destructive" });
    }
  };

  const handleExport = () => {
    const rows = filtered.map((p) => ({
      "Apólice": p.policy_number || "",
      "Cliente": p.client_name || "",
      "Ramo": p.insurance_line || "",
      "Seguradora": p.insurer || "",
      "Vencimento": p.end_date ? parseLocalDate(p.end_date).toLocaleDateString("pt-BR") : "",
      "Prêmio": p.premium || 0,
      "Vendedor": p.salesperson_name || p.salesperson_email || "",
      "Status": p.status || "",
    }));
    exportToCsv(`renovacoes_perdidas_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  const kpiCards = [
    { icon: XCircle, label: "Apólices não renovadas", value: loading ? "…" : totalPerdidas, color: "text-destructive bg-destructive/10" },
    { icon: CircleDollarSign, label: "Prêmio perdido", value: loading ? "…" : fmt(premioPerdido), color: "text-amber-500 bg-amber-500/10" },
    { icon: TrendingDown, label: "Prêmio médio perdido", value: loading ? "…" : fmt(premioMedio), color: "text-chart-4 bg-chart-4/10" },
    { icon: Percent, label: "Taxa de não renovação", value: loading ? "…" : (taxaPerda === null ? "—" : `${taxaPerda}%`), color: "text-chart-5 bg-chart-5/10" },
  ];

  const daysExpired = (p) => {
    const end = parseLocalDate(p.end_date);
    if (!end) return null;
    return Math.round((today - end) / 86400000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-heading font-bold text-foreground">Renovações Perdidas</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {filtered.length} apólices vencidas sem renovação · recontate o cliente e abra uma nova renovação de carteira para recuperar
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0}>
          <Download className="h-4 w-4 mr-2" /> Exportar
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((k) => (
          <div key={k.label} className="bg-card border border-border rounded-xl p-4 flex items-center gap-3">
            <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${k.color}`}>
              <k.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground leading-tight">{k.label}</p>
              <p className="text-lg font-heading font-bold text-foreground">{k.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar apólice, cliente, seguradora, ramo..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
        </div>
        {isOperator && (
          <Select value={vendedorEmail || "all"} onValueChange={(v) => setVendedorEmail(v === "all" ? "" : v)}>
            <SelectTrigger className="w-56 h-9 text-sm bg-muted/40"><SelectValue placeholder="Todos os corretores" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os corretores</SelectItem>
              {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-xl py-14 text-center">
          <p className="text-sm text-muted-foreground">Nenhuma apólice não renovada.</p>
          <p className="text-xs text-muted-foreground mt-1">Apólices vencidas sem renovação aparecerão aqui para recontato.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Apólice", "Cliente", "Ramo", "Seguradora", "Vencimento", "Dias vencida", "Prêmio", "Vendedor", "Recontato", ""].map((h, i) => (
                    <th key={i} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const days = daysExpired(p);
                  return (
                    <tr key={p.id} className="border-b border-border/50 transition-colors cursor-pointer hover:bg-muted/20" onClick={() => navigate(`/gestao-apolices/${p.id}`)}>
                      <td className="px-4 py-3 text-xs font-mono text-foreground whitespace-nowrap">{p.policy_number || "-"}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{p.client_name || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{p.insurance_line || "-"}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{p.insurer || "-"}</td>
                      <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                        {p.end_date ? parseLocalDate(p.end_date).toLocaleDateString("pt-BR") : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {days !== null ? (
                          <span className={`px-1.5 py-0.5 rounded ${days > 60 ? "text-destructive bg-destructive/10" : "text-amber-500 bg-amber-500/10"}`}>{days}d</span>
                        ) : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">{fmt(p.premium)}</td>
                      <td className="px-4 py-3 text-xs">{p.salesperson_name || p.salesperson_email || "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="sm"
                            className="h-7 px-2 gap-1 bg-primary text-primary-foreground hover:bg-primary/90"
                            onClick={() => handleStartRecontact(p)}
                            title="Abrir nova renovação de carteira para recontato"
                          >
                            <RotateCcw className="h-3 w-3" /> Recontato
                          </Button>
                          <a href={`tel:${p.salesperson_email}`} className="hidden" />
                        </div>
                      </td>
                      <td className="px-4 py-3"><ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <NewWalletRenewalDialog
        open={renewalOpen}
        onOpenChange={(o) => { setRenewalOpen(o); if (!o) setPrefill(null); }}
        onCreated={handleCreated}
        isOperator={isOperator}
        prefill={prefill}
      />
    </div>
  );
}