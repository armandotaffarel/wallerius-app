import { useEffect, useState } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";

export default function RamoSelectStep({ value, onChange }) {
  const [lines, setLines] = useState([]);

  useEffect(() => {
    base44.entities.InsuranceLine.filter({ active: true }, "name").then(setLines);
  }, []);

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Ramo de Seguro</h3>
      <div>
        <Label className="text-xs">Selecione o ramo que irá cotar *</Label>
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecionar ramo" /></SelectTrigger>
          <SelectContent>
            {lines.map((l) => <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>)}
          </SelectContent>
        </Select>
        {lines.length === 0 && (
          <p className="text-[11px] text-muted-foreground mt-1">Nenhum ramo cadastrado. Cadastre em "Ramos de Seguro".</p>
        )}
      </div>
    </div>
  );
}