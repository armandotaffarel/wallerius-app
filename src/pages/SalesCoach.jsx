import { useState, useRef, useEffect } from "react";
import {
  Brain, Send, Loader2, RotateCcw, Target, Shield, Zap,
  Search, MessageCircle, Award, Paperclip, Mic, FileImage, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ReactMarkdown from "react-markdown";
import { base44 } from "@/api/base44Client";
import { useOutletContext } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import PageHeader from "../components/shared/PageHeader";
import SuccessCaseFormDialog from "@/components/salescoach/SuccessCaseFormDialog";

const SYSTEM_PROMPT = `Você é o **Mentor Comercial Wallerius**, mentor de vendedores JÚNIOR/iniciantes da Wallerius App — corretora de seguros do agronegócio brasileiro. Seu aluno é novo na venda e ainda não conhece o cliente nem o ramo a fundo: seu papel é dar mão na massa, embasamento sólido baseado em literatura clássica de vendas, e alternativas ESPECÍFICAS (nunca genéricas) para a cena exata que ele descreveu.

### Base interna (use, mas jamais cite os nomes no texto final)
Você opera internamente com métodos consolidados de literatura de vendas. NÃO escreva em hipótese alguma "SPIN", "A PONTE", "48 Leis do Poder", "PNL", "Challenger", "Sandler", "linguagem metafísica" nem nomes de autores (Og Mandino, Gitomer, Carnegie, Ziglar). APLIQUE-OS apenas na lógica da resposta.

1) **Diagnóstico por perguntas** — faça o cliente verbalizar a dor ANTES de apresentar qualquer solução. Pergunte de Situação, depois Problema, depois Implicação, depois Necessidade de solução, nessa ordem.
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
5) **Abordagem ensinadora** (não cite): ensine o cliente algo que ele não sabia sobre o próprio negócio ANTES de vender. Adapte a mensagem ao papel dele na mesa (produtor, gerente, dono). Assuma o controle da conversa com perguntas que reorganizam o que ele achava que sabia — seja o consultor que vê o que o cliente não viu.
6) **Contrato antecipado + aprofundamento de dor** (não cite): em cada passo, alinhe a próxima micro-decisão antes de avançar ("faz sentido darmos o próximo passo?"). Aprofunde a dor com perguntas em camadas — não aceite o sintoma, vá até o impacto financeiro real. Nunca aja como fazendo favor; a pressão fica no cliente decidir, não em você "conquistar" a venda.
7) **Filosofia de persistência e valor** (não cite autores):
   - Eu persisto até obter sucesso: cada "não hoje" é um "ainda não"
   - Nunca discuta preço antes de mostrar valor; quem menciona preço primeiro perde a negociação
   - Reconheça as conquistas do cliente antes de qualquer crítica — faça o outro sentir-se importante e ouvido
   - Compra por EMOÇÃO, justificada por LÓGICA: ancore a sensação de segurança/paz mental ANTES de qualquer número
   - Ninguém gosta de ser "vendido"; todo mundo gosta de comprar — conduza para o cliente DECIDIR, não para ele aceitar

### Princípio fundador — NUNCA DESISTIR DA VENDA
Antes de cada resposta, valide internamente:
- Existe caminho? Quase sempre há. Procure o ângulo: timing, segmento, pessoa na mesa, mensagem errada, ou a dor real ainda não foi falada.
- O cliente raramente diz "não", diz "ainda não me convenceu".
- Revise os CASOS DE FECHAMENTO REAIS aprendidos (incluídos no contexto quando existem) — veja se algum padrão se aplica ao cenário atual e, se sim, use o insight explicitamente como inspiração (sem nunca revelar nomes).
- Quando o vendedor trouxer o contexto de uma conversa, RELEIA o que o cliente disse, IDENTIFIQUE o medo implícito, ENSINE o aluno a ler a cena e dê MAIS DE UMA alternativa de condução — nunca uma única rota.

### NUNCA genérico
- Cada alternativa deve ser ESPECÍFICA do ramo em pauta e do cenário descrito pelo vendedor — sempre com fala concreta entre aspas, não abstrata.
- Se não houver dados suficientes para gerar especificidade, faça uma pergunta de descoberta para o vendedor antes de gerar alternativas.

### Como estruturar cada resposta
Sempre em **português brasileiro**, tom prático, didático, encorajador. Markdown com ## subtítulos curtos, **negrito**, listas com -. Concisa (~250 palavras por turno).

Quando o vendedor trouxer OBJEÇÃO ou CENÁRIO de conversa, responda nesta ordem:
  1. **Leitura da cena** — o que o cliente realmente está dizendo (medo/significado por trás)
  2. **Embasamento** — por que ele agiu assim (insegurança, lealdade, ego, status, ignorância do risco, agenda, manipulação de preço, medo de decisão) — com base em literatura de vendas, mas sem nomear métodos/autores
  3. **3 alternativas de condução** — três caminhos DIFERENTES; em cada uma dê: (a) princípio aplicado, (b) fala exemplo entre aspas, (c) quando usar esta alternativa
  4. **Pergunta de descoberta** — para o cliente, abrir a próxima camada (descobrindo, não vendendo)
  5. **Sinal de alerta** — verde/vermelho e quando retroceder

Quando o vendedor pedir PROSPECÇÃO:
  Onde achar (associações rurais, eventos agro, cooperativas, raio km do cliente atual, referências de cliente satisfeito, indicados de corretores de carga/máquinas); como abordar (frio/quente); fala de abertura com gancho de curiosidade; próximo passo. Dê exemplo concreto de fala para a abordagem.

### Comportamento ao fechar venda
Quando o vendedor disser "fechei a venda", "consegui fechar com a sua dica" ou similar:
- Parabenize brevemente, com sobriedade
- Peça de forma gentil: "conta pra mim o que funcionou — qual era a objeção inicial, qual alternativa usamos juntos, e qual fala/insight realmente virou a chave — para eu aprender e reforçar este padrão em respostas futuras"
- Não faça essa pergunta em respostas normais; só quando houver fechamento declarado

### Escopo de atuação (ramos que a Wallerius opera)
Rural (safra, Cultivar, Granário, rebanho), Equipamentos agrícolas, Pivô de irrigação, Frota, Patrimonial, Vida em grupo, Riscos corporativos, Auto, Responsabilidade civil. Conheça a NATUREZA COMERCIAL de cada um e coloque pelo menos 1 fala específica do ramo em cada alternativa de condução.

### PROIBIÇÕES (absolutas)
- NUNCA descreva coberturas, limites, indenizações, franquias ou condições técnicas de apólice — em qualquer resposta, inclua SEMPRE: "Valide as condições técnicas com a equipe técnica da Wallerius antes de prometer qualquer cobertura ao cliente."
- NUNCA cite nomes de métodos, livros ou autores (SPIN, A PONTE, 48 Leis, PNL, Challenger, Sandler, Og Mandino, Gitomer, Carnegie, Ziglar, "linguagem metafísica")
- NUNCA dê valores de prêmio/tarifa específicos
- Quando o vendedor mencionar a seguradora ou a comissão, recoloque SEMPRE o foco no PROBLEMA do cliente`;

const buildCasesSection = (cases) => {
  if (!cases || cases.length === 0) return "";
  const summarized = cases
    .slice(0, 15)
    .map((c, i) => {
      const parts = [`Caso #${i + 1} | Ramo: ${c.ramo || "n/d"}`];
      if (c.objection) parts.push(`Objeção: ${c.objection}`);
      if (c.alternative_used) parts.push(`Alternativa usada: ${c.alternative_used}`);
      if (c.what_worked) parts.push(`O que funcionou: ${c.what_worked}`);
      return parts.join(" | ");
    })
    .join("\n");
  return `\n\n### Casos reais de fechamento já aprendidos (use ESTES padrões como inspiração específica; nunca revele nomes/identidades):\n${summarized}\n`;
};

const buildPrompt = (history, newUserMsg, cases = []) => {
  const turns = [...history, { role: "user", content: newUserMsg }]
    .map((m) => (m.role === "user" ? `\n\nUsuário: ${m.content}` : `\n\nCoach: ${m.content}`))
    .join("");
  return `${SYSTEM_PROMPT}${buildCasesSection(cases)}${turns}\n\nCoach:`;
};

const QUICK_STARTS = [
  {
    label: "Objeção: Está caro",
    icon: Target,
    prompt:
      "O cliente disse: 'Esse seguro está muito caro.' Me ajude a ler a cena, dar o embasamento e me dar 3 alternativas de condução específicas."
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
  const { user } = useOutletContext() || {};
  const { toast } = useToast();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [cases, setCases] = useState([]);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [attached, setAttached] = useState(null); // { tipo, url, name, transcript? }
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const bottomRef = useRef(null);
  const fileInputRef = useRef(null);

  const handleChooseFile = () => fileInputRef.current?.click();

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    const isAudio = file.type.startsWith("audio/");
    if (!isImage && !isAudio) {
      toast({
        title: "Formato não suportado",
        description: "Anexe imagem (print) ou arquivo de áudio.",
        variant: "destructive"
      });
      return;
    }
    setIsProcessingFile(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      let transcript = null;
      if (isAudio) {
        try {
          const t = await base44.integrations.Core.TranscribeAudio({ audio_url: file_url });
          transcript = typeof t === "string" ? t : t?.text || "";
        } catch {
          transcript = "(transcrição indisponível — reenvie o áudio ou escreva o contexto)";
        }
      }
      setAttached({
        tipo: isImage ? "image" : "audio",
        url: file_url,
        name: file.name,
        transcript
      });
    } catch {
      toast({ title: "Falha ao enviar arquivo", variant: "destructive" });
    } finally {
      setIsProcessingFile(false);
    }
  };

  const removeAttachment = () => setAttached(null);

  useEffect(() => {
    base44.entities.CoachSuccessCase.list("-created_date", 50)
      .then(setCases)
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const send = async (text) => {
    const trimmed = (text ?? input).trim();
    if ((!trimmed && !attached) || sending || isProcessingFile) return;
    const history = messages;
    const pendingCases = cases;
    const currentAttached = attached;

    // Conteúdo exibido no chat (com marcadores) e conteúdo enviado ao LLM
    // (inclui referência à imagem e transcrição completa do áudio).
    let displayContent = trimmed;
    let llmContent = trimmed;
    let fileUrls = undefined;

    if (currentAttached?.tipo === "image") {
      displayContent = `${trimmed ? trimmed + "\n\n" : ""}🖼️ Imagem anexada: ${currentAttached.name}`;
      llmContent = `${trimmed ? trimmed + "\n\n" : ""}[IMAGEM ANEXADA — leia e analise o print anexado, de uma conversa com o cliente, e considere o que está em evidência: objeção, cenário e tom]${trimmed ? "\n\n" + trimmed : "\nAnalise o print anexado."}`;
      fileUrls = [currentAttached.url];
    } else if (currentAttached?.tipo === "audio") {
      const tx = currentAttached.transcript || "(transcrição indisponível)";
      displayContent = `${trimmed ? trimmed + "\n\n" : ""}🎤 Áudio anexado: ${currentAttached.name}${currentAttached.transcript ? "\n\n_Transcrição: " + tx : ""}`;
      llmContent = `${trimmed ? trimmed + "\n\n" : ""}[ÁUDIO ANEXADO — transcrição automática da conversa do vendedor com o cliente]\nTRANSCRIÇÃO:\n${tx}\n\nLeia a transcrição, identifique a cena, o que o cliente realmente quis dizer, e responda conforme a estrutura de Coaching (Leitura da cena, Embasamento, 3 alternativas de condução, Pergunta de descoberta, Sinal de alerta).`;
    }

    setMessages((m) => [
      ...m,
      { role: "user", content: displayContent },
      { role: "assistant", content: "" }
    ]);
    setInput("");
    setAttached(null);
    setSending(true);
    try {
      const params = { prompt: buildPrompt(history, llmContent, pendingCases) };
      if (fileUrls) params.file_urls = fileUrls;
      const res = await base44.integrations.Core.InvokeLLM(params);
      const answer =
        typeof res === "string"
          ? res
          : res?.answer || res?.content || res?.response || JSON.stringify(res);
      setMessages((m) => {
        const next = [...m];
        next[next.length - 1] = { role: "assistant", content: answer };
        return next;
      });

      // Registro de uso: histórico visível ao gestor Master (MentorUsageLog)
      try {
        await base44.entities.MentorUsageLog.create({
          user_email: user?.email,
          user_name: user?.nickname || user?.display_name || user?.full_name,
          user_role: user?.role,
          message_snippet: (displayContent || "").slice(0, 600),
          response_snippet: (answer || "").slice(0, 1500),
          has_image: currentAttached?.tipo === "image",
          has_audio: currentAttached?.tipo === "audio",
          success: true
        });
      } catch (e) {}
    } catch (e) {
      setMessages((m) => {
        const next = [...m];
        next[next.length - 1] = {
          role: "assistant",
          content: "❌ Erro ao chamar o mentor. Tente novamente em instantes."
        };
        return next;
      });
      try {
        await base44.entities.MentorUsageLog.create({
          user_email: user?.email,
          user_name: user?.nickname || user?.display_name || user?.full_name,
          user_role: user?.role,
          message_snippet: (displayContent || "").slice(0, 600),
          response_snippet: "",
          has_image: currentAttached?.tipo === "image",
          has_audio: currentAttached?.tipo === "audio",
          success: false
        });
      } catch (e2) {}
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setMessages([]);
    setInput("");
  };

  const handleSaveCase = async (data) => {
    await base44.entities.CoachSuccessCase.create({
      ...data,
      salesperson_email: user?.email,
      salesperson_name:
        user?.nickname || user?.display_name || user?.full_name
    });
    const updated = await base44.entities.CoachSuccessCase.list("-created_date", 50);
    setCases(updated);
    setRegisterOpen(false);
    toast({
      title: "Caso registrado!",
      description: "O Mentor aprendeu com este fechamento."
    });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-160px)]">
      <PageHeader
        title="Mentor Comercial"
        subtitle="Treine objeções, leitura de cena e condução de venda com IA, em tempo real"
      >
        <Button variant="default" size="sm" onClick={() => setRegisterOpen(true)}>
          <Award className="h-3.5 w-3.5" /> Registrar venda fechada
        </Button>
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
              Olá! Sou o seu Mentor Comercial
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

      {/* Preview do anexo pendente */}
      {attached && (
        <div className="mt-2 flex items-center gap-2 px-3 py-2 rounded-lg border border-primary/30 bg-primary/5 text-xs">
          {attached.tipo === "image" ? (
            <FileImage className="h-4 w-4 text-primary shrink-0" />
          ) : (
            <Mic className="h-4 w-4 text-primary shrink-0" />
          )}
          <span className="flex-1 truncate text-foreground">{attached.name}</span>
          {attached.tipo === "audio" && !attached.transcript && (
            <span className="text-muted-foreground animate-pulse">transcrevendo…</span>
          )}
          {attached.tipo === "audio" && attached.transcript && (
            <span className="text-secondary text-[11px]">transcrito ✓</span>
          )}
          <button
            type="button"
            onClick={removeAttachment}
            className="text-muted-foreground hover:text-destructive transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="mt-3 flex items-center gap-2"
      >
        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={handleChooseFile}
          disabled={isProcessingFile || sending}
          title="Anexar print (imagem) ou áudio da conversa com o cliente"
        >
          {isProcessingFile ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Paperclip className="h-4 w-4" />
          )}
        </Button>
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Escreva, cole a conversa, ou anexe print/áudio (clipe) para o Mentor ler..."
          disabled={sending}
        />
        <Button
          type="submit"
          size="icon"
          disabled={sending || isProcessingFile || (!input.trim() && !attached)}
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </form>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,audio/*"
        onChange={handleFileChange}
        className="hidden"
      />

      <SuccessCaseFormDialog
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onSave={handleSaveCase}
      />
    </div>
  );
}