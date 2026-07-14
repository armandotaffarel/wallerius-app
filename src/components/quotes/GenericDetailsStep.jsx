import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function GenericDetailsStep({ form, set }) {
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Detalhes</h3>
      <div>
        <Label className="text-xs">Observações</Label>
        <Textarea value={form.notes || ""} onChange={e => set("notes", e.target.value)} rows={4} placeholder="Coloque aqui o que precisar" className="bg-muted/50" />
      </div>
    </div>
  );
}