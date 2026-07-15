import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

export default function ClientPdfListEditor({ label, placeholder, items, setItems }) {
  const [draft, setDraft] = useState("");

  const add = () => {
    const value = draft.trim();
    if (!value) return;
    setItems([...items, value]);
    setDraft("");
  };

  const remove = (i) => setItems(items.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex gap-2">
        <Input
          placeholder={placeholder}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
        />
        <Button type="button" size="sm" variant="outline" onClick={add} className="gap-1.5 shrink-0">
          <Plus className="h-3.5 w-3.5" /> Adicionar
        </Button>
      </div>
      {items.length > 0 && (
        <ul className="space-y-1">
          {items.map((item, i) => (
            <li key={i} className="flex items-center justify-between gap-2 bg-muted/50 rounded-md px-3 py-1.5 text-sm">
              <span className="text-foreground">{item}</span>
              <Button type="button" size="icon" variant="ghost" className="h-6 w-6" onClick={() => remove(i)}>
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}