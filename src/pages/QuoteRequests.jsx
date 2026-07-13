import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Search, Calculator, Clock, CheckCircle2, XCircle, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { base44 } from "@/api/base44Client";
import StatusBadge from "../components/shared/StatusBadge";
import RequestQuoteDialog from "../components/quoterequests/RequestQuoteDialog";
import RespondQuoteDialog from "../components/quoterequests/RespondQuoteDialog";

const TYPE_LABELS = {
  rural: "Rural / Agrícola", auto: "Auto", patrimonial: "Patrimonial", life: "Vida em Grupo",
  fleet: "Frota", equipment: "Equipamentos", liability: "RC Geral", corporate: "Riscos Corporativos", other: "Outros",
};

export default function QuoteRequests() {
  const { user, userRole } = useOutletContext();
  const isInternalTeam = ["master", "admin_revenda", "backoffice"].includes(userRole);

  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [requestOpen, setRequestOpen] = useState(false);
  const [respondingQuote, setRespondingQuote] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const load = async () => {
    setLoading(true);
    let data = await base44.entities.Quote.list("-created_date", 200);
    if (!isInternalTeam) {
      data = data.filter((q) => q.salesperson_email === user?.email);
    }
    setQuotes(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  const handleCreateRequest = async (form) => {
    await base44.entities.Quote.create({
      ...form,
      status: "pending",
      salesperson_email: user?.email,
    });
    load();
  };

  const handleRespond = async (id, data) => {
    await base44.entities.Quote.update(id, data);
    load();
  };

  const handleDecision = async (quote, status) => {
    setUpdatingId(quote.id);
    await base44.entities.Quote.update(quote.id, { status });
    setQuotes((prev) => prev.map((q) => (q.id === quote.id ? { ...q, status } : q)));
    setUpdatingId(null);
  };

  const filtered = quotes.filter((q) =>
    !search ||
    q.client_name?.toLowerCase().includes(search.toLowerCase()) ||
    q.type?.toLowerCase().includes(search.toLowerCase())
  );

  const pending = quotes.filter((q) => q.status === "pending").length;
  const quoted = quotes.filter((q) => q.status === "quoted").length;
  const approved = quotes.filter((q) => q.status === "approved").length;

  const fmt = (v) => v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Solicitações de Cotação</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {isInternalTeam ? "Responda as cotações solicitadas pelos vendedores" : "Solicite cotações de qualquer ramo de seguro"}
          </p>
        </div>
        {!isInternalTeam && (
          <Button onClick={() => setRequestOpen(true)} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova Solicitação
          </Button>
        )}
      </div>

      <div className="grid grid-cols-3 gap-4">
        {[
          { icon: Clock, label: "Aguardando Cotação", value: pending, color: "text-amber-400 bg-amber-500/10" },
          { icon: FileText, label: "Cotadas (aguardando decisão)", value: quoted, color: "text-blue-400 bg-blue-500/10" },
          { icon: CheckCircle2, label: "Aprovadas", value: approved, color: "text-secondary bg-secondary/10" },
        ].map((k) => (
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

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por cliente ou ramo..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-muted/50" />
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/30">
                  {["Ramo", "Cliente", "Vendedor", "Seguradora", "Prêmio", "Status", "Data", ""].map((h) => (
                    <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((q) => (
                  <tr key={q.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Calculator className="h-4 w-4 text-primary/60" />
                        <span className="text-sm font-medium">{TYPE_LABELS[q.type] || q.type}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.salesperson_email || "-"}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.insurer || "-"}</td>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground">{fmt(q.premium_estimate)}</td>
                    <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{q.created_date ? new Date(q.created_date).toLocaleDateString("pt-BR") : "-"}</td>
                    <td className="px-4 py-3">
                      {isInternalTeam && q.status === "pending" && (
                        <Button size="sm" variant="outline" onClick={() => setRespondingQuote(q)}>Responder</Button>
                      )}
                      {isInternalTeam && q.status !== "pending" && q.documents?.length > 0 && (
                        <a href={q.documents[0]} target="_blank" rel="noopener noreferrer">
                          <FileText className="h-4 w-4 text-primary hover:text-primary/70" />
                        </a>
                      )}
                      {!isInternalTeam && q.status === "quoted" && (
                        <div className="flex gap-1.5">
                          <Button size="sm" disabled={updatingId === q.id} onClick={() => handleDecision(q, "approved")} className="bg-secondary text-secondary-foreground hover:bg-secondary/90 h-7 px-2 text-xs">
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" /> Aprovar
                          </Button>
                          <Button size="sm" variant="outline" disabled={updatingId === q.id} onClick={() => handleDecision(q, "rejected")} className="h-7 px-2 text-xs">
                            <XCircle className="h-3.5 w-3.5 mr-1" /> Recusar
                          </Button>
                        </div>
                      )}
                      {!isInternalTeam && q.status !== "quoted" && q.documents?.length > 0 && (
                        <a href={q.documents[0]} target="_blank" rel="noopener noreferrer">
                          <FileText className="h-4 w-4 text-primary hover:text-primary/70" />
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {isInternalTeam ? "Nenhuma solicitação de cotação recebida ainda" : "Você ainda não solicitou nenhuma cotação"}
            </div>
          )}
        </div>
      )}

      <RequestQuoteDialog open={requestOpen} onOpenChange={setRequestOpen} onSave={handleCreateRequest} />
      <RespondQuoteDialog open={!!respondingQuote} onOpenChange={(v) => !v && setRespondingQuote(null)} quote={respondingQuote} onSave={handleRespond} />
    </div>
  );
}