import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Plus, Loader2, MessageSquare, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import ClosingConversation from "@/components/closingassistant/ClosingConversation";

const brl = (v) => {
  const n = Number(v || 0);
  return isNaN(n) ? String(v ?? "-") : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
};

function buildSummary(q) {
  const rows = [];
  rows.push(`- Processo: ${q.process_number || "-"}`);
  rows.push(`- Ramo: ${q.type || "-"}`);
  rows.push(`- Cliente: ${q.client_name || "-"}${q.client_cpf_cnpj ? " (" + q.client_cpf_cnpj + ")" : ""}`);
  rows.push(`- Seguradora: ${q.closed_insurer || q.insurer || "-"}`);
  rows.push(`- Prêmio líquido: ${brl(q.net_premium)}`);
  rows.push(`- Prêmio total: ${brl(q.total_premium)}`);
  if (q.worked_commission) rows.push(`- Comissão trabalhada: ${brl(q.worked_commission)}${q.commission_rate_worked ? " (" + q.commission_rate_worked + "%)" : ""}`);
  if (q.payment_method) rows.push(`- Pagamento: ${q.payment_method}${q.installments_count ? " em " + q.installments_count + "x" : ""}`);
  if (q.closing_coverage_start) rows.push(`- Início de vigência: ${q.closing_coverage_start}`);
  rows.push(`- Vendedor: ${q.salesperson_name || "-"}${q.salesperson_email ? " (" + q.salesperson_email + ")" : ""}`);
  return `Fechamento registrado no sistema. Segue os dados para registro:\n\n${rows.join("\n")}\n\nPor favor, valide os dados do fechamento e confirme o registro. Verifique campos pendentes (forma de pagamento, parcelas, vigência) e me confirme para eu finalizar o registro na cotação (Quote ${q.id || ""}).`;
}

export default function ClosingAssistant() {
  const [params, setParams] = useSearchParams();
  const quoteId = params.get("quote_id");
  const [conversations, setConversations] = useState([]);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadConversations = async () => {
    setLoading(true);
    try {
      const list = await base44.agents.listConversations({ agent_name: "closing_assistant" });
      setConversations(Array.isArray(list) ? list : []);
    } catch (e) {
      setConversations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  // Seed a new conversation from a closed quote (?quote_id=...), or open the
  // existing seeded conversation if we already have one for that quote.
  useEffect(() => {
    if (loading || !quoteId || seeding) return;
    const existing = conversations.find((c) => c?.metadata?.quote_id === quoteId);
    if (existing) {
      setActive(existing);
      params.delete("quote_id");
      setParams(params, { replace: true });
      return;
    }
    let cancelled = false;
    setSeeding(true);
    (async () => {
      try {
        const q = await base44.entities.Quote.get(quoteId);
        const conv = await base44.agents.createConversation({
          agent_name: "closing_assistant",
          metadata: {
            quote_id: quoteId,
            process_number: q?.process_number || "",
            name: `Fechamento ${q?.process_number || quoteId}`,
          },
        });
        const seeded = await base44.agents.addMessage(conv, { role: "user", content: buildSummary(q) });
        if (cancelled) return;
        params.delete("quote_id");
        setParams(params, { replace: true });
        await loadConversations();
        setActive(seeded || conv);
      } catch (e) {
        if (cancelled) return;
        params.delete("quote_id");
        setParams(params, { replace: true });
      } finally {
        if (!cancelled) setSeeding(false);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, quoteId, seeding]);

  const newConversation = async () => {
    try {
      const conv = await base44.agents.createConversation({
        agent_name: "closing_assistant",
        metadata: { name: `Conversa ${new Date().toLocaleString("pt-BR")}` },
      });
      await loadConversations();
      setActive(conv);
    } catch (e) {
      /* ignore */
    }
  };

  const activeConv = active || conversations[0] || null;

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <div className="border-b border-border bg-card px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="font-heading text-lg font-semibold">Assistente de Fechamento</h1>
          <p className="text-xs text-muted-foreground">
            Recebe os dados a cada cotação fechada (negócio efetivado) para validar e registrar o fechamento.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={base44.agents.getWhatsAppConnectURL("closing_assistant")}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-secondary hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Conectar WhatsApp
          </a>
          <Button onClick={newConversation} variant="outline" size="sm">
            <Plus className="h-4 w-4" /> Nova conversa
          </Button>
        </div>
      </div>

      <div className="flex flex-1 min-h-0">
        <aside className="w-72 border-r border-border bg-card/40 overflow-y-auto kanban-scrollbar">
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-xs text-muted-foreground p-6 text-center">
              Nenhuma conversa ainda. Feche uma cotação para iniciar, ou use "Nova conversa".
            </p>
          ) : (
            <div className="p-2 space-y-1">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActive(c)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors ${activeConv?.id === c.id ? "bg-accent border-border" : "border-transparent hover:bg-accent/60"}`}
                >
                  <p className="text-sm font-medium truncate">
                    {c?.metadata?.name || c?.metadata?.process_number || `Conversa ${c.id?.slice(0, 6)}`}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {c?.metadata?.process_number
                      ? `Processo ${c.metadata.process_number}`
                      : c.created_date
                        ? new Date(c.created_date).toLocaleString("pt-BR")
                        : ""}
                  </p>
                </button>
              ))}
            </div>
          )}
        </aside>

        <main className="flex-1 min-h-0 bg-background">
          {activeConv ? (
            <ClosingConversation conversation={activeConv} />
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center px-6">
              <MessageSquare className="h-8 w-8 text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                Inicie uma conversa para o assistente te ajudar a registrar um fechamento.
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}