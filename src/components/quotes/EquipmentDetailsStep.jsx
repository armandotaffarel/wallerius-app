import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function EquipmentDetailsStep({ form, set }) {
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Detalhes</h3>
      <div>
        <Label className="text-xs">Tipo de Equipamento *</Label>
        <Input value={form.equipment_type || ""} onChange={e => set("equipment_type", e.target.value)} placeholder="Ex: Trator, Colheitadeira, Pulverizador..." className="bg-muted/50" />
      </div>
      <div>
        <Label className="text-xs">Observações</Label>
        <Textarea value={form.notes || ""} onChange={e => set("notes", e.target.value)} rows={4} placeholder="Coloque aqui o que precisar" className="bg-muted/50" />
      </div>
    </div>
  );
}