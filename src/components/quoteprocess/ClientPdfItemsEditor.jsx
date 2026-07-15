import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";

export default function ClientPdfItemsEditor({ items, setItems }) {
  const update = (i, field, value) => setItems(items.map((it, idx) => (idx === i ? { ...it, [field]: value } : it)));
  const remove = (i) => setItems(items.filter((_, idx) => idx !== i));
  const add = () => setItems([...items, { type: "", description: "", value: "" }]);

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground">Itens Segurados (veículos, equipamentos, propriedades...)</p>
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-12 gap-2 items-center">
          <Input className="col-span-3" placeholder="Tipo" value={it.type} onChange={(e) => update(i, "type", e.target.value)} />
          <Input className="col-span-6" placeholder="Descrição" value={it.description} onChange={(e) => update(i, "description", e.target.value)} />
          <Input className="col-span-2" placeholder="Valor" value={it.value} onChange={(e) => update(i, "value", e.target.value)} />
          <Button type="button" size="icon" variant="ghost" className="col-span-1" onClick={() => remove(i)}>
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </div>
      ))}
      <Button type="button" size="sm" variant="outline" onClick={add} className="gap-1.5">
        <Plus className="h-3.5 w-3.5" /> Adicionar Item
      </Button>
    </div>
  );
}