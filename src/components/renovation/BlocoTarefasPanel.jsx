import { useState } from "react";
import { Plus, Check, Trash2, StickyNote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fmtDate } from "@/lib/renovationConstants";

// Bloco de tarefas/anotações rápidas (notas livres do gestor). Pode aparecer como
// painel lateral (full=false) ou como tela cheia na aba TAREFAS (full=true).
export default function BlocoTarefasPanel({ notes = [], loading, onCreate, onToggle, onDelete }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");

  const submit = () => {
    if (!title.trim()) return;
    onCreate?.({ title: title.trim(), date: date || null });
    setTitle("");
    setDate("");
    setOpen(false);
  };

  return (
    <div className={`bg-card border border-border rounded-xl p-4 flex flex-col ${loading ? "min-h-[200px]" : ""}`}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <StickyNote className="h-4 w-4 text-primary" /> Bloco de tarefas
        </h3>
        <span className="text-[11px] bg-muted rounded px-2 py-0.5 font-medium">{notes.length}</span>
      </div>

      <Button
        variant="outline"
        size="sm"
        className="w-full justify-start text-muted-foreground mb-3"
        onClick={() => setOpen((v) => !v)}
      >
        <Plus className="h-4 w-4" /> Nova anotação
      </Button>

      {open && (
        <div className="space-y-2 mb-3 p-3 rounded-lg border border-dashed border-border bg-muted/30">
          <Input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Anotação / lembrete..."
            onKeyDown={(e) => e.key === "Enter" && submit()}
          />
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button size="sm" onClick={submit} disabled={!title.trim()}>Adicionar</Button>
          </div>
        </div>
      )}

      <div className={`space-y-1.5 ${!loading && notes.length === 0 ? "" : "overflow-y-auto kanban-scrollbar"} ${"max-h-[320px]"}`}>
        {loading ? (
          <p className="text-xs text-muted-foreground text-center py-6">Carregando...</p>
        ) : notes.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">Nenhuma anotação ainda.</p>
        ) : (
          notes.map((n) => (
            <div
              key={n.id}
              className="flex items-start gap-2 p-2 rounded-lg border border-border/60 hover:bg-accent/40 transition-colors group"
            >
              <button
                onClick={() => onToggle?.(n)}
                className={`mt-0.5 h-4 w-4 shrink-0 rounded border flex items-center justify-center transition-colors ${
                  n.done ? "bg-primary border-primary text-primary-foreground" : "border-border hover:border-primary"
                }`}
              >
                {n.done && <Check className="h-3 w-3" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={`text-xs leading-snug ${n.done ? "line-through text-muted-foreground" : "text-foreground"}`}>
                  {n.title}
                </p>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {n.created_by_name || n.created_by_email || "—"}
                  {n.date && <> · <span className="font-medium">{fmtDate(n.date)}</span></>}
                </p>
              </div>
              <button
                onClick={() => onDelete?.(n)}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}