import { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, FileText, CheckCircle2, Circle, Phone, Mail, MapPin, Building2, Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/shared/StatusBadge";
import { stageLabel } from "@/lib/crmStageMap";

const fmtDate = (d) =>
  d ? new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) : "—";

// Página de processos do cliente: reúne em um só lugar cotações, tarefas,
// oportunidades e apólices vinculadas ao cliente, com acesso direto a cada
// processo. Acessível ao clicar em qualquer nome de cliente dentro do CRM.
//
// Modos de acesso:
//  • /clientes/:id — cliente vinculado (client_id presente no registro).
//  • /clientes?nome=X — busca clientes cadastrados pelo nome (quando o
//    registro de origem não tem client_id, só o nome textual).
export default function ClientProcesses() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const nomeQuery = searchParams.get("nome");
  const navigate = useNavigate();

  const [clientId, setClientId] = useState(id || null);
  const [matches, setMatches] = useState(null); // resultado da busca por nome
  const [client, setClient] = useState(null);
  const [opps, setOpps] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [policies, setPolicies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Resolve o clientId: ou pelo :id da rota, ou buscando pelo nome.
  useEffect(() => {
    if (id) { setClientId(id); setMatches(null); return; }
    if (!nomeQuery) { setNotFound(true); setLoading(false); return; }
    setLoading(true);
    (async () => {
      try {
        const all = await base44.entities.Client.list("-created_date", 500).catch(() => []);
        const term = nomeQuery.trim().toLowerCase();
        const found = all.filter((c) => c.name?.toLowerCase().includes(term));
        if (found.length === 1) {
          setClientId(found[0].id);
          setMatches(null);
        } else {
          setMatches(found);
          setClientId(null);
          setLoading(false);
        }
      } catch {
        setMatches([]);
        setLoading(false);
      }
    })();
  }, [id, nomeQuery]);

  // Carrega o cliente e seus processos quando clientId está definido.
  useEffect(() => {
    if (!clientId) return;
    (async () => {
      setLoading(true);
      try {
        const [c, o, q, t, p] = await Promise.all([
          base44.entities.Client.get(clientId).catch(() => null),
          base44.entities.CRMOpportunity.filter({ client_id: clientId }).catch(() => []),
          base44.entities.Quote.filter({ client_id: clientId }).catch(() => []),
          base44.entities.Task.filter({ client_id: clientId }).catch(() => []),
          base44.entities.Policy.filter({ client_id: clientId }).catch(() => []),
        ]);
        if (!c) setNotFound(true);
        setClient(c);
        setOpps(o); setQuotes(q); setTasks(t); setPolicies(p);
      } finally {
        setLoading(false);
      }
    })();
  }, [clientId]);

  // ===== Busca por nome: múltiplos resultados =====
  if (matches !== null) {
    return (
      <div className="space-y-5">
        <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="-ml-2 text-muted-foreground">
          <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
        </Button>
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground flex items-center gap-2">
            <Search className="h-6 w-6 text-primary" />
            {matches.length > 0 ? `Clientes encontrados (${matches.length})` : "Nenhum cliente cadastrado"}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {matches.length > 0
              ? `Selecione o cliente para ver todos os processos vinculados.`
              : `Nenhum cliente cadastrado corresponde a "${nomeQuery}". Vincule o registro a um cliente para acesso direto.`}
          </p>
        </div>
        {matches.length > 0 && (
          <div className="bg-card border border-border rounded-xl overflow-hidden shadow-soft divide-y divide-border/50">
            {matches.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => { setMatches(null); setClientId(c.id); }}
                className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30"
              >
                <Building2 className="h-5 w-5 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground truncate">{c.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{c.cpf_cnpj || "Sem CPF/CNPJ"}{c.city ? ` · ${c.city}` : ""}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="space-y-4">
        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
        </Button>
        <p className="text-sm text-muted-foreground">Cliente não encontrado ou sem acesso.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Cabeçalho do cliente */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="-ml-2 text-muted-foreground">
            <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
          </Button>
          <h1 className="text-2xl font-heading font-bold text-foreground flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            {client?.name || "Cliente"}
          </h1>
          <div className="flex items-center gap-4 flex-wrap text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1"><FileText className="h-3.5 w-3.5" />{client?.cpf_cnpj || "Sem CPF/CNPJ"}</span>
            {client?.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{client.phone}</span>}
            {client?.email && <span className="inline-flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{client.email}</span>}
            {(client?.city || client?.state) && (
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{[client.city, client.state].filter(Boolean).join(" - ")}</span>
            )}
          </div>
        </div>
      </div>

      {/* Cotações */}
      <Section title="Cotações" count={quotes.length}>
        {quotes.map((q) => (
          <Row
            key={q.id}
            onClick={() => navigate(`/processo-cotacao?id=${q.id}`)}
            primary={q.process_number ? `Processo ${q.process_number}` : "Cotação"}
            secondary={q.type || "—"}
            right={<StatusBadge status={q.status} />}
            hint={fmtDate(q.created_date)}
          />
        ))}
      </Section>

      {/* Oportunidades */}
      <Section title="Oportunidades (CRM)" count={opps.length}>
        {opps.map((o) => (
          <Row
            key={o.id}
            onClick={() => navigate("/crm")}
            primary={o.client_name || "Oportunidade"}
            secondary={stageLabel(o.stage)}
            right={<StatusBadge status={o.stage} />}
            hint={fmtDate(o.created_date)}
          />
        ))}
      </Section>

      {/* Tarefas */}
      <Section title="Tarefas" count={tasks.length}>
        {tasks.map((t) => (
          <Row
            key={t.id}
            onClick={() => navigate("/crm")}
            primary={t.title}
            secondary={t.client_name || "—"}
            right={
              <span className="inline-flex items-center gap-1 text-xs">
                {t.completed ? <CheckCircle2 className="h-3.5 w-3.5 text-secondary" /> : <Circle className="h-3.5 w-3.5 text-muted-foreground" />}
                {t.completed ? "Concluída" : "Aberta"}
              </span>
            }
            hint={t.due_date ? `Vence ${fmtDate(t.due_date)}` : ""}
          />
        ))}
      </Section>

      {/* Apólices */}
      <Section title="Apólices" count={policies.length}>
        {policies.map((p) => (
          <Row
            key={p.id}
            onClick={() => navigate(`/gestao-apolices/${p.id}`)}
            primary={p.policy_number || "Apólice"}
            secondary={`${p.insurer || "—"} · ${p.insurance_line || "—"}`}
            right={<StatusBadge status={p.status} />}
            hint={p.end_date ? `Vigência até ${fmtDate(p.end_date)}` : ""}
          />
        ))}
      </Section>
    </div>
  );
}

function Section({ title, count, children }) {
  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden shadow-soft">
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <h3 className="text-sm font-heading font-semibold text-foreground">{title}</h3>
        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{count}</span>
      </div>
      <div className="divide-y divide-border/50">
        {children}
        {count === 0 && <p className="px-4 py-6 text-center text-sm text-muted-foreground">Nenhum registro.</p>}
      </div>
    </div>
  );
}

function Row({ onClick, primary, secondary, right, hint }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-foreground truncate">{primary}</p>
        <p className="text-xs text-muted-foreground truncate">{secondary}</p>
      </div>
      {hint && <span className="text-[11px] text-muted-foreground shrink-0 hidden sm:block">{hint}</span>}
      <div className="shrink-0">{right}</div>
    </button>
  );
}