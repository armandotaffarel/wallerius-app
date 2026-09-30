import { useState } from "react";
import { Zap, Plus, Check, Trash2, CalendarCheck } from "lucide-react";
import { brasiliaToday } from "@/lib/renovationConstants";

// Categorias das demandas diárias — usadas para mensurar o que está sendo criado.
const CATEGORIES = [
  { key: "ligacao", label: "Ligação", tone: "bg-primary/10 text-primary border-primary/20" },
  { key: "visita", label: "Visita", tone: "bg-chart-2/10 text-chart-2 border-chart-2/20" },
  { key: "documento", label: "Documento", tone: "bg-chart-4/10 text-chart-4 border-chart-4/20" },
  { key: "cotacao", label: "Cotação", tone: "bg-chart-3/10 text-chart-3 border-chart-3/20" },
  { key: "proposta", label: "Proposta", tone: "bg-chart-5/10 text-chart-5 border-chart-5/20" },
  { key: "retorno", label: "Retorno", tone: "bg-primary/10 text-primary border-primary/20" },
  { key: "outro", label: "Outro", tone: "bg-muted text-muted-foreground border-border" },
];
const catLabel = (k) => CATEGORIES.find((c) => c.key === k)?.label || "Outro";
const catTone = (k) => CATEGORIES.find((c) => c.key === k)?.tone || CATEGORIES[6].tone;

// Seção de Demandas Diárias — criação rápida inline + mensuração por categoria +
// conclusão por botão "ok" (marca done). Usa RenovationNote com date = hoje.
export default function DailyDemandsSection({ notes = [], onCreate, onToggle, onDelete }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("ligacao");

  const today = brasiliaToday();
  const todayNotes = notes.filter((n) => (n.date || "").slice(0, 10) === today);
  const pending = todayNotes.filter((n) => !n.done);
  const done = todayNotes.filter((n) => n.done);

  const submit = () => {
    if (!title.trim()) return;
    onCreate?.({ title: title.trim(), category, date: today });
    setTitle("");
    setCategory("ligacao");
  };

  // Mensuração por categoria (somente pendentes).
  const measure = CATEGORIES
    .map((c) => ({ ...c, count: pending.filter((n) => (n.category || "outro") === c.key).length }))
    .filter((c) => c.count > 0);

  return (
    <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <Zap className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Demandas Diárias</h3>
            <p className="text-xs text-muted-foreground">Crie e conclua as demandas do dia</p>
          </div>
        </div>
        <span className="text-[11px] bg-muted rounded px-2 py-0.5 font-medium whitespace-nowrap">
          {pending.length} em aberto · {done.length} concluídas
        </span>
      </div>

      {/* Formulário inline de criação */}
      <div className="flex flex-col sm:flex-row gap-2 mb-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Nova demanda para hoje..."
          className="flex-1 h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="h-9 rounded-md border border-input bg-transparent text-sm px-2 sm:w-40"
        >
          {CATEGORIES.map((c) => (
            <option key={c.key} value={c.key}>{c.label}</option>
          ))}
        </select>
        <button
          onClick={submit}
          disabled={!title.trim()}
          className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" /> Adicionar
        </button>
      </div>

      {/* Mensuração por categoria */}
      {measure.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {measure.map((c) => (
            <span key={c.key} className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border ${c.tone}`}>
              {c.label} <span className="font-bold">{c.count}</span>
            </span>
          ))}
        </div>
      )}

      {/* Lista de demandas */}
      {pending.length === 0 && done.length === 0 ? (
        <div className="text-center py-8 text-xs text-muted-foreground border border-dashed border-border rounded-lg">
          <CalendarCheck className="h-6 w-6 mx-auto mb-2 text-muted-foreground/50" />
          Nenhuma demanda criada para hoje.
        </div>
      ) : (
        <div className="space-y-1.5">
          {pending.map((n) => (
            <div key={n.id} className="flex items-start gap-2 p-2.5 rounded-lg border border-border/60 hover:bg-accent/40 transition-colors group">
              <button
                onClick={() => onToggle?.(n)}
                title="Concluir (ok)"
                className="mt-0.5 h-5 w-5 shrink-0 rounded-full border border-border hover:border-primary hover:bg-primary/10 flex items-center justify-center transition-colors"
              >
                <Check className="h-3 w-3 text-muted-foreground group-hover:text-primary" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-snug">{n.title}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{n.created_by_name || n.created_by_email || "—"}</p>
              </div>
              <span className={`inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded border ${catTone(n.category)}`}>
                {catLabel(n.category)}
              </span>
              <button
                onClick={() => onDelete?.(n)}
                className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}

          {done.length > 0 && (
            <div className="pt-2 mt-2 border-t border-border/60">
              <p className="text-[11px] text-muted-foreground mb-1.5 font-medium">Concluídas ({done.length})</p>
              <div className="space-y-1">
                {done.map((n) => (
                  <div key={n.id} className="flex items-center gap-2 p-1.5 rounded-lg group">
                    <button
                      onClick={() => onToggle?.(n)}
                      title="Reabrir"
                      className="h-5 w-5 shrink-0 rounded-full bg-primary border border-primary text-primary-foreground flex items-center justify-center"
                    >
                      <Check className="h-3 w-3" />
                    </button>
                    <p className="text-xs leading-snug line-through text-muted-foreground flex-1 truncate">{n.title}</p>
                    <span className={`inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded border opacity-60 ${catTone(n.category)}`}>
                      {catLabel(n.category)}
                    </span>
                    <button
                      onClick={() => onDelete?.(n)}
                      className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}