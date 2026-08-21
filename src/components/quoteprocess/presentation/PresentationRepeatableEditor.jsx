import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, Copy, ChevronUp, ChevronDown, Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

// Editor genérico de listas repetíveis com suporte a:
// - toggle "Exibir no PDF"
// - duplicar item
// - reordenar (↑ ↓)
// - excluir com confirmação
export default function PresentationRepeatableEditor({ label, addLabel, fields, items, setItems, defaultItem, nestedEditor }) {
  const [removing, setRemoving] = useState(null);

  const update = (i, key, value) => setItems(items.map((it, idx) => idx === i ? { ...it, [key]: value } : it));
  const updateItem = (i, newItem) => setItems(items.map((it, idx) => idx === i ? newItem : it));
  const remove = (i) => { setItems(items.filter((_, idx) => idx !== i)); setRemoving(null); };
  const add = () => {
    const base = defaultItem || Object.fromEntries(fields.map((f) => [f.key, f.type === "checkbox" ? false : ""]));
    setItems([...items, { ...base, show_in_pdf: true }]);
  };
  const duplicate = (i) => setItems([...items.slice(0, i + 1), { ...items[i] }, ...items.slice(i + 1)]);
  const moveUp = (i) => { if (i === 0) return; const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setItems(n); };
  const moveDown = (i) => { if (i === items.length - 1) return; const n = [...items]; [n[i], n[i + 1]] = [n[i + 1], n[i]]; setItems(n); };
  const togglePdf = (i) => update(i, "show_in_pdf", !items[i].show_in_pdf);

  return (
    <div className="space-y-3">
      {items.length === 0 && (
        <div className="text-center py-6 text-sm text-muted-foreground border border-dashed border-border rounded-xl">
          Nenhum item adicionado. Clique em "{addLabel}" para começar.
        </div>
      )}
      {items.map((it, i) => {
        const hidden = it.show_in_pdf === false;
        return (
          <div key={i} className={cn("border rounded-xl p-3 transition-all", hidden ? "border-border/50 opacity-60" : "border-border bg-background")}>
            {/* Header do item */}
            <div className="flex items-center justify-between mb-2 gap-1">
              <span className="text-xs font-medium text-muted-foreground">#{i + 1}</span>
              <div className="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  onClick={() => togglePdf(i)}
                  className={cn("flex items-center gap-1 text-[11px] px-2 py-1 rounded-full transition-colors", hidden ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary")}
                  title={hidden ? "Oculto do PDF" : "Visível no PDF"}
                >
                  {hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {hidden ? "Oculto" : "Exibir"}
                </button>
                <button type="button" onClick={() => moveUp(i)} disabled={i === 0} className="p-1 rounded hover:bg-muted disabled:opacity-30" title="Mover para cima">
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => moveDown(i)} disabled={i === items.length - 1} className="p-1 rounded hover:bg-muted disabled:opacity-30" title="Mover para baixo">
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => duplicate(i)} className="p-1 rounded hover:bg-muted text-muted-foreground" title="Duplicar">
                  <Copy className="h-3.5 w-3.5" />
                </button>
                {removing === i ? (
                  <>
                    <button type="button" onClick={() => remove(i)} className="text-[11px] text-destructive font-medium px-2 py-1 rounded hover:bg-destructive/10">Confirmar</button>
                    <button type="button" onClick={() => setRemoving(null)} className="text-[11px] text-muted-foreground px-2 py-1 rounded hover:bg-muted">Cancelar</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setRemoving(i)} className="p-1 rounded hover:bg-destructive/10 text-destructive" title="Excluir">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            {/* Campos */}
            <div className="grid grid-cols-2 gap-2">
              {fields.map((f) =>
                f.type === "textarea" ? (
                  <div key={f.key} className="col-span-2">
                    <Label className="text-[11px] text-muted-foreground">{f.label}</Label>
                    <Textarea rows={2} value={it[f.key] || ""} onChange={(e) => update(i, f.key, e.target.value)} className="bg-muted/40 text-sm mt-0.5 resize-none" />
                  </div>
                ) : f.type === "checkbox" ? (
                  <label key={f.key} className="col-span-2 flex items-center gap-2 text-xs cursor-pointer">
                    <input type="checkbox" checked={!!it[f.key]} onChange={(e) => update(i, f.key, e.target.checked)} className="rounded" />
                    {f.label}
                  </label>
                ) : f.type === "separator" ? (
                  <div key={f.key} className="col-span-2"><Label className="text-[11px] font-semibold text-primary uppercase tracking-wide">{f.label}</Label></div>
                ) : (
                  <div key={f.key} className={f.col2 ? "col-span-2" : ""}>
                    <Label className="text-[11px] text-muted-foreground">{f.label}</Label>
                    <Input value={it[f.key] || ""} onChange={(e) => update(i, f.key, e.target.value)} placeholder={f.placeholder || ""} className="bg-muted/40 text-sm h-8 mt-0.5" />
                  </div>
                )
              )}
            </div>

            {/* Editor aninhado — ex.: coberturas associadas a esta opção */}
            {nestedEditor && (
              <div className="mt-3 pt-3 border-t border-border/60">
                {nestedEditor(it, (newItem) => updateItem(i, newItem))}
              </div>
            )}
          </div>
        );
      })}
      <Button type="button" size="sm" variant="outline" onClick={add} className="gap-1.5 text-primary border-primary/30 hover:bg-primary/5">
        <Plus className="h-3.5 w-3.5" /> {addLabel}
      </Button>
    </div>
  );
}