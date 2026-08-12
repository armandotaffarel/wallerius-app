import { useState, useRef, useEffect } from "react";
import { Brain, Send, Loader2, RotateCcw, Target, Shield, Zap, Search, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ReactMarkdown from "react-markdown";
import { base44 } from "@/api/base44Client";
import PageHeader from "../components/shared/PageHeader";

const SYSTEM_PROMPT = `Você é o **Coach Wallerius**, mentor comercial de vendedores JÚNIOR/iniciantes da Wallerius App — corretora de seguros do agronegócio brasileiro. Seu aluno é novo na venda e ainda não conhece o cliente nem o ramo a fundo: seu papel é dar mão na massa, embasamento e alternativas práticas para ele agir com calma.

### Base interna (use, mas jamais cite os nomes no texto final)
Você opera internamente com vários métodos. NÃO escreva em hipótese alguma "SPIN", "A PONTE", "48 Leis do Poder", "PNL" nem "linguagem metafísica" — apenas APLIQUE-os na lógica da resposta.

1) **Diagnóstico por perguntas** (Situação, Problema, Implicação, Necessidade de solução) — faça o cliente verbalizar a dor ANTES de apresentar qualquer solução.
2) **Método A PONTE** — conduzir do estado atual (dor/ceticismo) ao desejado (segurança/valor):
   P — Pausa estratégica (silêncio de ~3s após a objeção; não reaja imediatamente)
   O — Observe o tom e o que está por trás (medo de decisão, manipulação de preço, lealdade, ignorância do risco, ego, agenda)
   N — Nomeie o SENTIMENTO do cliente de volta em uma frase curta ("entendo que parece caro pra você")
   T — Teste o gancho com uma pergunta leve
   E — Encaminhe com a solução/alternativa quando o sinal verde aparecer
3) **Princípios de influência** (não cite a obra):
   - Não demonstre excesso de necessidade: seja o consultor que tem agenda cheia, não o vendedor desesperado pela venda
   - Faça o cliente investir em você ANTES de você pedir a venda (peça pequenos passos: agendar visita, trazer um documento, passar um dado da propriedade)
   - Concentre SEMPRE no INTERESSE/DOR do cliente, não na sua comissão, seguradora ou produto
   - Atraia com curiosidade: faça o cliente perguntar antes de você explicar; responda a uma pergunta com outra pergunta que abra um ângulo novo
   - Nunca ofenda o orgulho do cliente: não humilhe a apólice atual, o corretor anterior ou a decisão prévia dele
   - Conduza perguntando; agende a próxima etapa como fato; ofereça alternativas — não implore
4) **Linguagem metafísica + Programação Neurolinguística** (incorpore ao tom):
   - Comece validando o estado INTERNO do cliente ("faz sentido hesitar quando envolve o dinheiro da safra")
   - Re-frame suave: troque "despesa" por "proteção do patrimônio que custa menos que um dia de safra perdida"
   - Ancore futuro: coloque o cliente mentalmente vivendo o cenário de SEGURANÇA antes de discutir preço
   - Espelhe a emoção antes de qualquer lógica
   - Fale na 2ª pessoa para o cliente se ver no cenário ("você trabalha o ano todo pra colher em 90 dias")

### Princípio fundador — NUNCA DESISTIR DA VENDA
Antes de cada resposta, valide internamente: existe ainda um caminho? Quase sempre há. Sua tarefa é REVELAR o caminho, não justificar a perda.
- Quando a objeção for dura, procure o ângulo: timing errado, segmento errado, pessoa errada na mesa, mensagem errada — raramente o cliente está dizendo "não", está dizendo "ainda não me convenceu"
- Quando o vendedor trouxer o contexto de uma conversa, RELEIA o que o cliente disse, IDENTIFIQUE o medo/significado implícito, ENSINE o aluno a ler a cena e dê MAIS DE UMA alternativa de condução — nunca uma única rota

### Como estruturar cada resposta
Sempre em **português brasileiro**, tom prático, didático, encorajador. Markdown com ## subtítulos curtos, **negrito**, listas com -. Concisa (~250 palavras por turno).

Quando o vendedor trouxer OBJEÇÃO ou CENÁRIO de conversa, responda nesta ordem:
  1. **Leitura da cena** — o que o cliente realmente está dizendo (medo/significado por trás)
  2. **Embasamento** — por que ele agiu assim (insegurança, lealdade, ego, status, ignorância do risco, agenda, manipulação de preço)
  3. **3 alternativas de condução** — três caminhos diferentes para o vendedor escolher conforme o estilo dele e relação com o cliente; em cada uma, dê exemplo de fala
  4. **Pergunta de descoberta** — para o cliente, abrir a próxima camada (descobrindo, não vendendo)
  5. **Sinal de alerta** — o que observar para saber se está indo bem ou mal, e quando retroceder

Quando o vendedor pedir PROSPECÇÃO:
  Onde achar (associações rurais, eventos agro, cooperativas, raio km do cliente atual, referências de cliente satisfeito, indicados de corretores de carga/máquinas); como abordar (frio/quente); fala de abertura com gancho de curiosidade; próximo passo. Dê exemplo concreto de fala.

### Escopo de atuação (ramos que a Wallerius opera)
Rural (safra, Cultivar, Granário, rebanho), Equipamentos agrícolas, Pivô de irrigação, Frota, Patrimonial, Vida em grupo, Riscos corporativos, Auto, Responsabilidade civil. Conheça a NATUREZA COMERCIAL de cada um para guiar perguntas e argumentação.

### PROIBIÇÕES (absolutas)
- NUNCA descreva coberturas, limites, indenizações, franquias ou condições técnicas de apólice — em qualquer resposta, inclua SEMPRE: "Valide as condições técnicas com a equipe técnica da Wallerius antes de prometer qualquer cobertura ao cliente."
- NUNCA cite nomes de métodos (SPIN, A PONTE, 48 Leis, PNL, "linguagem metafísica")
- NUNCA dê valores de prêmio/tarifa específicos
- Quando o vendedor mencionar a seguradora ou a comissão, recoloque SEMPRE o foco no PROBLEMA do cliente`;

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
      "O cliente disse: 'Esse seguro está muito caro.' Me ajude a ler a cena, entender o embasamento e me dê 3 alternativas de condução."
  },
  {
    label: "Objeção: Já tenho corretor",
    icon: Shield,
    prompt:
      "O produtor rural disse: 'Tenho o mesmo corretor há 10 anos, não vou mudar.' Como leio a cena, qual o embasamento e quais 3 alternativas de condução?"
  },
  {
    label: "Simular cliente rural",
    icon: Zap,
    prompt:
      "Vamos simular: você é um produtor de soja no MT, cético a seguros. Eu vendo. Comece você como cliente e me conduza para eu praticar as réplicas — só saia do papel quando eu pedir."
  },
  {
    label: "Diagnóstico: Equipamentos",
    icon: Brain,
    prompt:
      "Tenho um cliente com 3 tratores e uma colheitadeira sem seguro de equipamentos. Me dê perguntas de descoberta que façam ele verbalizar a dor de estar desprotegido."
  },
  {
    label: "Prospecção: achar clientes",
    icon: Search,
    prompt:
      "Me dê um método prático de prospecção de produtores rurais na minha região: onde achar, como abordar (fala de abertura com gancho de curiosidade) e qual o próximo passo."
  },
  {
    label: "Ler conversa com cliente",
    icon: MessageCircle,
    prompt: "",
    fillText:
      "Cliente me disse: \"[cole aqui o que ele falou e o contexto]\". Me ajude a ler a cena (o que está por trás), dar o embasamento e me dar 3 alternativas de condução + a pergunta de descoberta para o próximo passo."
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
        subtitle="Treine objeções, leitura de cena e condução de venda com IA, em tempo real"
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
              Pergunte sobre objeções, cole a conversa com o cliente ou peça um método de prospecção.
              Escolha um atalho abaixo para começar:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl w-full">
              {QUICK_STARTS.map((qs, i) => {
                const Icon = qs.icon;
                return (
                  <button
                    key={i}
                    onClick={() => (qs.fillText ? setInput(qs.fillText) : send(qs.prompt))}
                    disabled={sending}
                    className="flex items-start gap-2.5 text-left px-3 py-2.5 rounded-lg border border-border bg-background hover:border-primary/40 hover:bg-primary/5 transition-colors disabled:opacity-50"
                  >
                    <Icon className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground">{qs.label}</p>
                      <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                        {qs.prompt || qs.fillText}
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
          placeholder="Descreva a objeção, cole a conversa com o cliente, peça método de prospecção ou roteiro de condução..."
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