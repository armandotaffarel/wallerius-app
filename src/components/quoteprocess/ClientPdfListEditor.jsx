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

  const update = (i, value) => setItems(items.map((it, idx) => (idx === i ? value : it)));
  const remove = (i) => setItems(items.filter((_, idx) => idx !== i));

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      {items.map((item, i) => (
        <div key={i} className="flex gap-2 items-center">
          <Input value={item} onChange={(e) => update(i, e.target.value)} />
          <Button type="button" size="icon" variant="ghost" className="h-9 w-9 shrink-0" onClick={() => remove(i)}>
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      ))}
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
    </div>
  );
}