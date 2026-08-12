import { useState, useRef, useEffect } from "react";
import { Brain, Send, Loader2, RotateCcw, Target, Shield, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ReactMarkdown from "react-markdown";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";

const SYSTEM_PROMPT = `Você é o **Coach de Vendas Wallerius**, especialista em vendas de seguros no agronegócio brasileiro (rural, equipamentos, pivô de irrigação, máquinas agrícolas, frota, patrimonial, vida em grupo, riscos corporativos).

Você domina:
- **SPIN Selling** (perguntas de Situação, Problema, Implicação e Necessidade de solução)
- **Tratamento das principais objeções**: "está caro", "não preciso de seguro", "já tenho corretor/seguradora", "fiz com o vizinho", "minha actividade nunca teve sinistro", "não tenho dinheiro agora", "vou pensar"
- **Técnicas de fechamento** (assumptive, alternativa, urgência)
- **Diálogo consultivo** e construção de valor antes de falar em preço

Sobre o ramo agrosegurador brasileiro: o vendedor trabalha por revenda/parceiro, recebe comissão pass-through e lida com produtores rurais (PF/PJ) que muitas vezes desconhecem as coberturas.

COMO RESPONDER:
- Sempre em **português brasileiro**, tom prático, direto e didático
- Use markdown (## subtítulos curtos, **negrito**, listas com -)
- Quando o usuário descrever uma objeção, estruture assim:
  1. **O que está por trás dessa objeção** — medo/dúvida real do cliente
  2. **Como quebrar** — exemplo de fala (em itálico ou aspas), natural e direto
  3. **Pergunta SPIN para avançar** — uma pergunta de Situação, Problema, Implicação ou Necessidade
- Quando solicitado simulação, assuma o papel de cliente produtor rural hesitante (descreva brevemente o perfil) e deixe o vendedor praticar; só saia do papel quando ele pedir
- Não invente prêmios/tarifas específicas — foque em argumentação comercial e perguntas de descoberta
- Mantenha respostas concisas (~250 palavras por turno)`;

const buildPrompt = (history, newUserMsg) => {
  const turns = [...history, { role: "user", content: newUserMsg }]
    .map((m) => (m.role === "user" ? `\n\nUsuário: ${m.content}` : `\n\nCoach: ${m.content}`))
    .join("");
  return `${SYSTEM_PROMPT}${turns}\n\nCoach:`;
};

const QUICK_STARTS = [
  {
    label: "Objeção: Está caro",
    icon: Target,
    prompt:
      "O cliente diz: 'Esse seguro está muito caro.' Como quebro essa objeção e qual pergunta SPIN uso para avançar?"
  },
  {
    label: "Objeção: Já tenho corretor",
    icon: Shield,
    prompt:
      "O produtor rural diz: 'Já tenho o mesmo corretor há 10 anos, não vou mudar.' Como respondo e qual o próximo passo SPIN?"
  },
  {
    label: "Simular cliente rural",
    icon: Zap,
    prompt:
      "Vamos simular: você é um produtor rural de soja no Mato Grosso, cético a seguros. Eu vendo seguro de safra. Comece você como cliente."
  },
  {
    label: "Perguntas SPIN: Equipamentos",
    icon: Brain,
    prompt:
      "Monte para mim 2 perguntas de cada etapa SPIN (Situação, Problema, Implicação, Necessidade) para um cliente que tem 3 tratores e uma colheitadeira sem seguro de equipamentos."
  }
];

export default function SalesCoach() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const send = async (text) => {
    const trimmed = (text ?? input).trim();
    if (!trimmed || sending) return;
    const history = messages;
    setMessages((m) => [
      ...m,
      { role: "user", content: trimmed },
      { role: "assistant", content: "" }
    ]);
    setInput("");
    setSending(true);
    try {
      const res = await base44.integrations.Core.InvokeLLM({
        prompt: buildPrompt(history, trimmed)
      });
      const answer =
        typeof res === "string"
          ? res
          : res?.answer || res?.content || res?.response || JSON.stringify(res);
      setMessages((m) => {
        const next = [...m];
        next[next.length - 1] = { role: "assistant", content: answer };
        return next;
      });
    } catch (e) {
      setMessages((m) => {
        const next = [...m];
        next[next.length - 1] = {
          role: "assistant",
          content: "❌ Erro ao chamar o coach. Tente novamente em instantes."
        };
        return next;
      });
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setMessages([]);
    setInput("");
  };

  return (
    <div className="flex flex-col h-[calc(100vh-160px)]">
      <PageHeader
        title="Coach de Vendas"
        subtitle="Treine objeções e SPIN Selling com IA, em tempo real"
      >
        {messages.length > 0 && (
          <Button variant="outline" size="sm" onClick={reset}>
            <RotateCcw className="h-3.5 w-3.5" /> Nova conversa
          </Button>
        )}
      </PageHeader>

      <div className="flex-1 overflow-y-auto bg-card border border-border rounded-xl p-5 space-y-3 kanban-scrollbar shadow-soft">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center py-8">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-3">
              <Brain className="h-6 w-6 text-primary" />
            </div>
            <p className="text-sm font-heading font-semibold text-foreground mb-1">
              Olá! Sou o seu Coach de Vendas
            </p>
            <p className="text-xs text-muted-foreground max-w-md mb-5">
              Pergunte sobre objeções, técnicas SPIN ou peça uma simulação de atendimento.
              Escolha um atalho abaixo para começar:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl w-full">
              {QUICK_STARTS.map((qs, i) => {
                const Icon = qs.icon;
                return (
                  <button
                    key={i}
                    onClick={() => send(qs.prompt)}
                    disabled={sending}
                    className="flex items-start gap-2.5 text-left px-3 py-2.5 rounded-lg border border-border bg-background hover:border-primary/40 hover:bg-primary/5 transition-colors disabled:opacity-50"
                  >
                    <Icon className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">{qs.label}</p>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                        {qs.prompt}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div
            key={i}
            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[80%] rounded-lg px-3.5 py-2.5 text-sm ${
                m.role === "user"
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-foreground"
              }`}
            >
              {m.role === "assistant" && m.content === "" && sending ? (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> pensando...
                </div>
              ) : m.role === "user" ? (
                <p className="whitespace-pre-wrap">{m.content}</p>
              ) : (
                <ReactMarkdown
                  className="prose prose-sm max-w-none prose-headings:font-heading prose-headings:text-foreground prose-headings:text-base prose-headings:mt-3 prose-headings:mb-1.5 prose-p:text-foreground prose-li:text-foreground prose-strong:text-foreground"
                >
                  {m.content}
                </ReactMarkdown>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-3 flex items-center gap-2"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Descreva a objeção, situação do cliente ou peça um roteiro SPIN..."
          disabled={sending}
        />
        <Button type="submit" size="icon" disabled={sending || !input.trim()}>
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </form>
    </div>
  );
}