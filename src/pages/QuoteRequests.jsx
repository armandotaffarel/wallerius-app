import { useState, useEffect } from "react";
import { useOutletContext, useNavigate } from "react-router-dom";
import { Hash, Clock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/shared/StatusBadge";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";

const VENDOR_TABS = [
  { key: "cadastrando", label: "Cadastrando", statuses: ["cadastrando"] },
  { key: "solicitadas", label: "Cotações Solicitadas", statuses: ["aguardando_atribuicao", "atribuida_operador", "em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes"] },
  { key: "recebidas", label: "Cotações Recebidas", statuses: ["enviada_vendedor", "proposta_apresentada", "em_negociacao", "revisao_solicitada"] },
  { key: "fechamento", label: "Fechamento / Transmissão", statuses: ["negociacao_fechada", "dados_fechamento_pendente", "aguardando_transmissao", "atribuida_transmissao", "em_transmissao", "pendencia_transmissao", "transmitida", "apolice_emitida"] },
];

const timeSince = (date) => {
  if (!date) return "-";
  const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
  if (mins < 60) return `há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `há ${hours}h ${mins % 60}min`;
  return `há ${Math.floor(hours / 24)} dias`;
};

export default function QuoteRequests() {
  const { user, userRole } = useOutletContext();
  const navigate = useNavigate();
  const isOperator = ["master", "backoffice"].includes(userRole);
  const { requestDeleteConfirmation } = useDeleteGuard();

  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState(false);

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const data = await base44.entities.Quote.list("-created_date", 300);
      setQuotes(data);
    } catch (e) {
      setLoadError(true);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, [userRole, user?.email]);

  const assignToMe = async (quoteId) => {
    setBusyId(quoteId);
    const res = await base44.functions.invoke("quoteProcessAction", { action: "assign_to_me", quote_id: quoteId });
    setBusyId(null);
    if (res.data?.error) { alert(res.data.error); return; }
    load();
  };

  const assignTransmissionToMe = async (quoteId) => {
    setBusyId(quoteId);
    const res = await base44.functions.invoke("quoteProcessAction", { action: "assign_transmission_to_me", quote_id: quoteId });
    setBusyId(null);
    if (res.data?.error) { alert(res.data.error); return; }
    load();
  };

  const closeQuote = async (quoteId) => {
    const reason = prompt("Motivo do encerramento (processo sem retorno):");
    if (reason === null) return;
    setBusyId(quoteId);
    const res = await base44.functions.invoke("quoteProcessAction", { action: "cancel", quote_id: quoteId, reason });
    setBusyId(null);
    if (res.data?.error) { alert(res.data.error); return; }
    load();
  };

  const handleDelete = (quote) => {
    requestDeleteConfirmation(async () => {
      await base44.entities.Quote.delete(quote.id);
      setQuotes((prev) => prev.filter((q) => q.id !== quote.id));
    }, `Excluir o processo ${quote.process_number || ""}? Esta ação não pode ser desfeita.`);
  };

  const Row = ({ q, action }) => (
    <tr className="border-b border-border/50 hover:bg-muted/20 transition-colors">
      <td className="px-4 py-3"><div className="flex items-center gap-1.5 text-sm font-semibold"><Hash className="h-3.5 w-3.5 text-primary/60" />{q.process_number}</div></td>
      <td className="px-4 py-3 text-sm text-foreground">{q.client_name || "-"}</td>
      <td className="px-4 py-3 text-xs text-muted-foreground">{q.type}</td>
      <td className="px-4 py-3 text-xs text-muted-foreground">{isOperator ? (q.salesperson_email || "-") : (q.operator_email || "-")}</td>
      <td className="px-4 py-3"><StatusBadge status={q.status} /></td>
      <td className="px-4 py-3 text-xs text-muted-foreground"><div className="flex items-center gap-1"><Clock className="h-3 w-3" />{timeSince(q.sent_to_operator_at || q.created_date)}</div></td>
      <td className="px-4 py-3">
        <div className="flex gap-1.5">
          {action}
          <Button size="sm" variant="outline" className="h-7 px-2 text-xs" onClick={() => navigate(`/quote-process?id=${q.id}`)}>Abrir processo</Button>
          <Button size="sm" variant="outline" className="h-7 w-7 p-0 text-destructive hover:text-destructive" onClick={() => handleDelete(q)}>
            <Trash2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      </td>
    </tr>
  );

  const Table = ({ rows, actionFor }) => (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-muted/30">
              {["Processo", "Cliente", "Ramo", isOperator ? "Vendedor" : "Operador", "Status", "Tempo", ""].map((h) => (
                <th key={h} className="text-left text-[11px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-3">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>{rows.map((q) => <Row key={q.id} q={q} action={actionFor ? actionFor(q) : null} />)}</tbody>
        </table>
      </div>
      {rows.length === 0 && <div className="py-10 text-center text-sm text-muted-foreground">Nenhum processo nesta fila</div>}
    </div>
  );

  if (loading) return <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;

  if (loadError) return (
    <div className="flex flex-col items-center gap-3 py-20 text-sm text-muted-foreground">
      <p>Não foi possível carregar a fila de processos.</p>
      <Button size="sm" variant="outline" onClick={load}>Tentar novamente</Button>
    </div>
  );

  if (!isOperator) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Solicitações de Cotação</h1>
          <p className="text-sm text-muted-foreground mt-1">Acompanhe seus processos em cada etapa</p>
        </div>
        <Tabs defaultValue="cadastrando">
          <TabsList>{VENDOR_TABS.map((t) => <TabsTrigger key={t.key} value={t.key}>{t.label}</TabsTrigger>)}</TabsList>
          {VENDOR_TABS.map((t) => (
            <TabsContent key={t.key} value={t.key} className="mt-4">
              <Table rows={quotes.filter((q) => t.statuses.includes(q.status))} />
            </TabsContent>
          ))}
        </Tabs>
      </div>
    );
  }

  const disponiveis = quotes.filter((q) => q.status === "aguardando_atribuicao" && !q.operator_email);
  const minhas = quotes.filter((q) => q.operator_email === user?.email && ["atribuida_operador", "em_cotacao", "em_negociacao_seguradora", "pendencia_informacoes", "revisao_solicitada"].includes(q.status));
  const enviadas = quotes.filter((q) => q.operator_email === user?.email && ["enviada_vendedor", "proposta_apresentada", "em_negociacao", "negociacao_fechada", "dados_fechamento_pendente"].includes(q.status));
  const transmDisponiveis = quotes.filter((q) => q.status === "aguardando_transmissao" && !q.transmission_operator_email);
  const transmMinhas = quotes.filter((q) => q.transmission_operator_email === user?.email && ["atribuida_transmissao", "em_transmissao", "pendencia_transmissao", "transmitida"].includes(q.status));
  const transmConcluidas = quotes.filter((q) => q.status === "apolice_emitida");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-heading font-bold text-foreground">Solicitações de Cotação</h1>
        <p className="text-sm text-muted-foreground mt-1">Fila de atribuição, cotação e transmissão</p>
      </div>
      <Tabs defaultValue="disponiveis">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="disponiveis">Disponíveis</TabsTrigger>
          <TabsTrigger value="minhas">Atribuídas a Mim</TabsTrigger>
          <TabsTrigger value="enviadas">Enviadas ao Vendedor</TabsTrigger>
          <TabsTrigger value="transm_disponiveis">Transmissão Disponível</TabsTrigger>
          <TabsTrigger value="transm_minhas">Minhas Transmissões</TabsTrigger>
          <TabsTrigger value="transm_concluidas">Apólices Emitidas</TabsTrigger>
        </TabsList>
        <TabsContent value="disponiveis" className="mt-4">
          <Table rows={disponiveis} actionFor={(q) => (
            <Button size="sm" disabled={busyId === q.id} onClick={() => assignToMe(q.id)} className="bg-primary text-primary-foreground h-7 px-2 text-xs">
              {busyId === q.id ? "Atribuindo..." : "ATRIBUIR PARA MIM"}
            </Button>
          )} />
        </TabsContent>
        <TabsContent value="minhas" className="mt-4">
          <Table rows={minhas} actionFor={(q) => (
            <Button size="sm" variant="outline" disabled={busyId === q.id} onClick={() => closeQuote(q.id)} className="h-7 px-2 text-xs text-destructive hover:text-destructive">
              Sem Retorno
            </Button>
          )} />
        </TabsContent>
        <TabsContent value="enviadas" className="mt-4">
          <Table rows={enviadas} actionFor={(q) => (
            <Button size="sm" variant="outline" disabled={busyId === q.id} onClick={() => closeQuote(q.id)} className="h-7 px-2 text-xs text-destructive hover:text-destructive">
              Sem Retorno
            </Button>
          )} />
        </TabsContent>
        <TabsContent value="transm_disponiveis" className="mt-4">
          <Table rows={transmDisponiveis} actionFor={(q) => (
            <Button size="sm" disabled={busyId === q.id} onClick={() => assignTransmissionToMe(q.id)} className="bg-primary text-primary-foreground h-7 px-2 text-xs">
              {busyId === q.id ? "Atribuindo..." : "ATRIBUIR TRANSMISSÃO"}
            </Button>
          )} />
        </TabsContent>
        <TabsContent value="transm_minhas" className="mt-4"><Table rows={transmMinhas} /></TabsContent>
        <TabsContent value="transm_concluidas" className="mt-4"><Table rows={transmConcluidas} /></TabsContent>
      </Tabs>
    </div>
  );
}