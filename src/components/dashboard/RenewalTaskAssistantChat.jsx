import { useState, useEffect, useRef } from "react";
import { BellRing, Send, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ReactMarkdown from "react-markdown";
import { base44 } from "@/api/base44Client";

export default function RenewalTaskAssistantChat({ user, executive = false }) {
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const threadRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    const init = async () => {
      const conv = await base44.agents.createConversation({
        agent_name: "renewal_task_assistant",
        metadata: { name: "Assistente de Renovações e Tarefas", description: "Avisos proativos de renovações e tarefas pendentes" }
      });
      if (!cancelled) setConversation(conv);
    };
    init();
    return () => { cancelled = true; };
  }, [user]);

  useEffect(() => {
    if (!conversation?.id) return;
    const unsubscribe = base44.agents.subscribeToConversation(conversation.id, (data) => {
      setMessages(data.messages || []);
    });
    return () => unsubscribe();
  }, [conversation?.id]);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages]);

  const handleSend = async (text) => {
    if (!text?.trim() || !conversation || sending) return;
    setSending(true);
    setInput("");
    await base44.agents.addMessage(conversation, { role: "user", content: text });
    setSending(false);
  };

  const visibleMessages = messages.filter((m, i) => !(i === 0 && m.role === "user"));

  const handleCheckNow = () => {
    handleSend("Verifique minhas renovações próximas do vencimento e minhas tarefas pendentes e me avise o que precisa de atenção.");
  };

  return (
    <div className={`flex min-w-0 flex-col ${executive ? `${visibleMessages.length ? "h-72" : "min-h-44"} p-4 sm:p-5` : "h-[420px] rounded-xl border border-border bg-card p-5"}`}>
      <div className="mb-3 flex items-start gap-2">
        <div className={`grid shrink-0 place-items-center ${executive ? "mt-0.5 text-muted-foreground" : "size-8 rounded-lg bg-primary/10 text-primary"}`}>
          <BellRing className="size-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className={`font-semibold text-foreground ${executive ? "font-heading text-base leading-tight" : "text-sm"}`}>Assistente de Renovações e Tarefas</h3>
          <p className={`${executive ? "mt-1 text-xs" : "text-[11px]"} text-muted-foreground`}>Avisos sobre renovações e ajuda para finalizar tarefas</p>
        </div>
      </div>

      <div ref={threadRef} className="min-h-0 flex-1 overflow-y-auto space-y-3 mb-3 pr-1">
        {visibleMessages.length === 0 && (
          <div className={`flex h-full flex-col justify-center ${executive ? "items-start gap-1.5" : "items-center gap-3"}`}>
            <p className={`text-xs text-muted-foreground ${executive ? "text-left" : "text-center"}`}>Verifique suas renovações e tarefas pendentes quando quiser.</p>
            <Button size="sm" variant={executive ? "ghost" : "default"} className={executive ? "-ml-2 h-7 px-2 text-primary hover:text-primary" : undefined} onClick={handleCheckNow} disabled={sending || !conversation}>
              {sending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <BellRing className="h-4 w-4 mr-2" />}
              Verificar agora
            </Button>
          </div>
        )}
        {visibleMessages.map((m, i) => (
          <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
              {m.role === "user" ? (
                <p>{m.content}</p>
              ) : (
                <ReactMarkdown className="prose prose-sm prose-invert max-w-none">{m.content}</ReactMarkdown>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); handleSend(input); }}
        className="flex items-center gap-2"
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Peça ajuda para finalizar uma tarefa..."
          aria-label="Mensagem para o assistente"
          className={executive ? "min-w-0 bg-card" : undefined}
          disabled={sending || !conversation}
        />
        <Button type="submit" size="icon" variant={executive ? "outline" : "default"} className={executive ? "shrink-0 text-primary hover:text-primary" : "shrink-0"} aria-label="Enviar mensagem" disabled={sending || !input.trim() || !conversation}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </form>
    </div>
  );
}