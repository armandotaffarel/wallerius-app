import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CATEGORY_FIELDS } from "@/lib/quoteBranchConfig";

export default function GenericDetailsStep({ category, form, set }) {
  const fields = CATEGORY_FIELDS[category] || CATEGORY_FIELDS.generico;
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Detalhes do Seguro</h3>
      <div className="grid grid-cols-2 gap-3">
        {fields.map(f => (
          <div key={f.key}>
            <Label className="text-xs">{f.label}</Label>
            {f.type === "select" ? (
              <Select value={form[f.key] || ""} onValueChange={v => set(f.key, v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar" /></SelectTrigger>
                <SelectContent>{f.options.map(o => <SelectItem key={o} value={o}>{o}</SelectItem>)}</SelectContent>
              </Select>
            ) : (
              <Input type={f.type === "number" ? "number" : "text"} value={form[f.key] || ""} onChange={e => set(f.key, e.target.value)} className="bg-muted/50" />
            )}
          </div>
        ))}
      </div>
      <div><Label className="text-xs">Observações</Label><Textarea value={form.notes || ""} onChange={e => set("notes", e.target.value)} rows={2} className="bg-muted/50" /></div>
    </div>
  );
}