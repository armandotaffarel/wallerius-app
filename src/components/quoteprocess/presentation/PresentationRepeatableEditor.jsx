import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

// Editor genérico de listas repetíveis (coberturas, assistências, cláusulas,
// informações adicionais, itens segurados e opções de cotação). Todos os campos são opcionais.
export default function PresentationRepeatableEditor({ label, addLabel, fields, items, setItems }) {
  const update = (i, key, value) => setItems(items.map((it, idx) => (idx === i ? { ...it, [key]: value } : it)));
  const remove = (i) => setItems(items.filter((_, idx) => idx !== i));
  const add = () => setItems([...items, Object.fromEntries(fields.map((f) => [f.key, f.type === "checkbox" ? false : ""]))]);

  return (
    <div className="space-y-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {items.map((it, i) => (
        <div key={i} className="border border-border rounded-lg p-3 relative">
          <Button type="button" size="icon" variant="ghost" className="absolute top-2 right-2 h-7 w-7" onClick={() => remove(i)}>
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
          <div className="grid grid-cols-2 gap-2 pr-8">
            {fields.map((f) => f.type === "textarea" ? (
              <div key={f.key} className="col-span-2">
                <Label className="text-[11px]">{f.label}</Label>
                <Textarea rows={2} value={it[f.key] || ""} onChange={(e) => update(i, f.key, e.target.value)} className="bg-muted/50 text-sm" />
              </div>
            ) : f.type === "checkbox" ? (
              <label key={f.key} className="col-span-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={!!it[f.key]} onChange={(e) => update(i, f.key, e.target.checked)} />
                {f.label}
              </label>
            ) : (
              <div key={f.key}>
                <Label className="text-[11px]">{f.label}</Label>
                <Input value={it[f.key] || ""} onChange={(e) => update(i, f.key, e.target.value)} className="bg-muted/50 text-sm" />
              </div>
            ))}
          </div>
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" onClick={add} className="gap-1.5">
        <Plus className="h-3.5 w-3.5" /> {addLabel}
      </Button>
    </div>
  );
}