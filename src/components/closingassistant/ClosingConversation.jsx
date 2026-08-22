import { useEffect, useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import ReactMarkdown from "react-markdown";
import { Send, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const fmt = (t) => {
  if (!t) return "";
  return new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

const ToolBadge = ({ tc }) => {
  const status = tc?.status || "pending";
  const label = tc?.name || "tool";
  const fail = ["failed", "error"].includes(status);
  const ok = ["completed", "success"].includes(status);
  const cls = fail
    ? "bg-red-100 text-red-700"
    : ok
      ? "bg-emerald-100 text-emerald-700"
      : "bg-slate-100 text-slate-600";
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full ${cls}`}>
      {label} · {status}
    </span>
  );
};

export default function ClosingConversation({ conversation }) {
  const [messages, setMessages] = useState(conversation?.messages || []);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    setMessages(conversation?.messages || []);
    if (!conversation?.id) return;
    const unsub = base44.agents.subscribeToConversation(conversation.id, (data) => {
      setMessages(data?.messages || []);
    });
    return () => (unsub && unsub());
  }, [conversation?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    if (!input.trim() || sending || !conversation?.id) return;
    setSending(true);
    const text = input.trim();
    setInput("");
    try {
      const updated = await base44.agents.addMessage(conversation, { role: "user", content: text });
      if (updated?.messages) setMessages(updated.messages);
      else setMessages((m) => [...m, { role: "user", content: text }]);
    } catch (e) {
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto kanban-scrollbar px-4 py-5 space-y-4">
        {messages.length === 0 && (
          <div className="text-sm text-muted-foreground text-center py-10">
            Inicie a conversa enviando uma mensagem.
          </div>
        )}
        {messages.map((m, i) => {
          const isUser = m.role === "user";
          return (
            <div key={i} className={isUser ? "flex justify-end" : "flex justify-start"}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${isUser ? "bg-primary text-primary-foreground" : "bg-card border border-border"}`}>
                {m.content &&
                  (isUser ? (
                    <p className="text-sm whitespace-pre-wrap">{m.content}</p>
                  ) : (
                    <ReactMarkdown className="text-sm prose prose-sm max-w-none">{m.content}</ReactMarkdown>
                  ))}
                {m.tool_calls?.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.tool_calls.map((tc, idx) => (
                      <ToolBadge key={idx} tc={tc} />
                    ))}
                  </div>
                )}
                {m.created_date && (
                  <div className={`text-[10px] mt-1 ${isUser ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                    {fmt(m.created_date)}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>
      <div className="border-t border-border p-3 flex items-center gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Mensagem para o assistente..."
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
        />
        <Button size="icon" onClick={send} disabled={sending || !input.trim()}>
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
}