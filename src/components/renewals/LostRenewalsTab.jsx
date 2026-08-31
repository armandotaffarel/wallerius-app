import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Download, XCircle, RotateCcw, ChevronRight, Phone, Mail, Percent, TrendingDown, CircleDollarSign } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import StatusBadge from "@/components/shared/StatusBadge";
import { useToast } from "@/components/ui/use-toast";
import { exportToCsv } from "@/lib/exportCsv";
import { getUserDisplayName } from "@/lib/userDisplay";

const fmt = (v) => (v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "R$ 0,00");
const PERDIDA_STATUS = "negocio_perdido";

function parseLocalDate(s) {
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    const [y, m, d] = s.slice(0, 10).split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

// Aba "Renovações Perdidas": lista exclusivamente processos de renovação de carteira
// marcados como negocio_perdido, para que a equipe possa recontatar o cliente e
// reabrir a negociação quando houver oportunidade de recuperar o negócio.
export default function LostRenewalsTab({ user, userRole }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [quotes, setQuotes] = useState([]);
  const [allQuotes, setAllQuotes] = useState([]); // todas as renovações de carteira (para taxa de perda)
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [vendedorEmail, setVendedorEmail] = useState("");
  const [vendedores, setVendedores] = useState([]);
  const [reopeningId, setReopeningId] = useState(null);

  const isOperator = userRole === "master" || userRole === "backoffice";
  const isSeller = userRole === "vendedor" || userRole === "preposto";
  const isMine = (q) => !!user?.email && (
    q.salesperson_email === user.email ||
    q.preposto_email === user.email ||
    q.preposto1_vendedor_email === user.email ||
    q.preposto2_vendedor_email === user.email
  );

  const load = async () => {
    setLoading(true);
    try {
      const data = await base44.entities.Quote.list("-created_date", 300);
      const carteira = data.filter((q) => q.origem === "renovacao_carteira");
      setAllQuotes(carteira);
      setQuotes(carteira.filter((q) => q.status === PERDIDA_STATUS));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  // Atualização em tempo real: recarrega a lista quando um Quote relevante muda.
  useEffect(() => {
    const unsubscribe = base44.entities.Quote.subscribe(() => {
      base44.entities.Quote.list("-created_date", 300)
        .then((data) => {
          const carteira = data.filter((q) => q.origem === "renovacao_carteira");
          setAllQuotes(carteira);
          setQuotes(carteira.filter((q) => q.status === PERDIDA_STATUS));
        })
        .catch(() => {});
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    base44.functions.invoke("listUsersByRole", { role: "vendedor" })
      .then((res) => setVendedores(res.data?.users || []))
      .catch(() => {});
  }, []);

  const handleReopen = async (q) => {
    setReopeningId(q.id);
    try {
      const res = await base44.functions.invoke("quoteProcessAction", { action: "reopen_lost", quote_id: q.id });
      if (res.data?.success) {
        toast({ title: "Negócio reaberto", description: `Processo ${q.process_number} voltou para negociação.` });
        setQuotes((prev) => prev.filter((x) => x.id !== q.id));
      }
    } catch (e) {
      toast({ title: "Erro ao reabrir", description: e.message || "Tente novamente.", variant: "destructive" });
    } finally {
      setReopeningId(null);
    }
  };

  const term = search.trim().toLowerCase();
  const filtered = quotes
    .filter((q) => {
      if (isSeller && !isMine(q)) return false;
      if (vendedorEmail && q.salesperson_email !== vendedorEmail) return false;
      if (!term) return true;
      return [
        q.process_number, q.client_name, q.client_cpf_cnpj, q.prior_policy_number,
        q.prior_insurer, q.type, q.salesperson_email, q.salesperson_name, q.lost_reason,
      ].some((v) => v && v.toLowerCase().includes(term));
    })
    .sort((a, b) => new Date(b.updated_date || 0) - new Date(a.updated_date || 0));

  const totalPerdidas = filtered.length;
  const premioPerdido = filtered.reduce((s, q) => s + (q.prior_premium || 0), 0);
  const premioMedio = totalPerdidas > 0 ? premioPerdido / totalPerdidas : 0;

  // Taxa de perda sobre tudo que já foi avaliado (efetivado + perdido) — escopo do vendedor respeitado.
  const scopedAll = isSeller ? allQuotes.filter(isMine) : allQuotes;
  const efetivadas = scopedAll.filter((q) => ["negocio_efetivado", "apolice_emitida"].includes(q.status)).length;
  const perdidasCount = scopedAll.filter((q) => q.status === PERDIDA_STATUS).length;
  const totalAvaliado = efetivadas + perdidasCount;
  const taxaPerda = totalAvaliado > 0 ? Math.round((perdidasCount / totalAvaliado) * 100) : null;

  const handleExport = () => {
    const rows = filtered.map((q) => ({
      "Processo": q.process_number || "",
      "Cliente": q.client_name || "",
      "Ramo": q.type || "",
      "Apólice Anterior": q.prior_policy_number || "",
      "Seguradora Anterior": q.prior_insurer || "",
      "Vencimento": q.prior_coverage_end || "",
      "Prêmio anterior": q.prior_premium || 0,
      "Vendedor": q.salesperson_name || q.salesperson_email || "",
      "Motivo perda": q.lost_reason || "",
      "Atualizado em": q.updated_date || "",
    }));
    exportToCsv(`renovacoes_perdidas_${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  const kpiCards = [
    { icon: XCircle, label: "Renovações perdidas", value: loading ? "…" : totalPerdidas, color: "text-destructive bg-destructive/10" },
    { icon: CircleDollarSign, label: "Prêmio perdido (carteira)", value: loading ? "…" : fmt(premioPerdido), color: "text-amber-500 bg-amber-500/10" },
    { icon: TrendingDown, label: "Prêmio médio perdido", value: loading ? "…" : fmt(premioMedio), color: "text-chart-4 bg-chart-4/10" },
    { icon: Percent, label: "Taxa de perda", value: loading ? "…" : (taxaPerda === null ? "—" : `${taxaPerda}%`), color: "text-chart-5 bg-chart-5/10" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-heading font-bold text-foreground">Renovações Perdidas</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {filtered.length} negócios perdidos · recontate o cliente e reabra a negociação quando houver oportunidade de recuperar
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
          <Input placeholder="Buscar processo, cliente, apólice anterior, motivo..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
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
          <p className="text-sm text-muted-foreground">Nenhuma renovação perdida registrada.</p>
          <p className="text-xs text-muted-foreground mt-1">Negócios marcados como perdidos aparecerão aqui para recontato.</p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Processo", "Cliente", "Ramo", "Apólice Ant.", "Seguradora Ant.", "Vencimento", "Prêmio ant.", "Vendedor", "Motivo perda", "Recontato", ""].map((h, i) => (
                    <th key={i} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => (
                  <tr key={q.id} className="border-b border-border/50 transition-colors cursor-pointer hover:bg-muted/20" onClick={() => navigate(`/quote-process?id=${q.id}`)}>
                    <td className="px-4 py-3 text-xs font-mono text-foreground whitespace-nowrap">#{q.process_number || "-"}</td>
                    <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{q.type || "-"}</td>
                    <td className="px-4 py-3 text-xs font-mono text-muted-foreground">{q.prior_policy_number || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.prior_insurer || "-"}</td>
                    <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">
                      {q.prior_coverage_end ? parseLocalDate(q.prior_coverage_end).toLocaleDateString("pt-BR") : "-"}
                    </td>
                    <td className="px-4 py-3 text-xs text-foreground whitespace-nowrap">{fmt(q.prior_premium)}</td>
                    <td className="px-4 py-3 text-xs">{q.salesperson_name || q.salesperson_email || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground max-w-[180px] truncate" title={q.lost_reason || ""}>{q.lost_reason || "-"}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 gap-1 text-secondary hover:text-secondary border-secondary/30 hover:border-secondary/50"
                          disabled={reopeningId === q.id}
                          onClick={() => handleReopen(q)}
                          title="Reabrir negociação para recontato"
                        >
                          <RotateCcw className="h-3 w-3" /> {reopeningId === q.id ? "..." : "Reabrir"}
                        </Button>
                        {q.insured_phone && (
                          <a href={`tel:${q.insured_phone}`} title={q.insured_phone} className="text-muted-foreground hover:text-primary p-1">
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {q.insured_email && (
                          <a href={`mailto:${q.insured_email}`} title={q.insured_email} className="text-muted-foreground hover:text-primary p-1">
                            <Mail className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3"><ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" /></td>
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