import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";

const typeLabels = { weekly: "Semanal", monthly: "Mensal", quarterly: "Trimestral", annual: "Anual" };
const metricLabels = {
  premium: "Prêmio (R$)",
  policies: "Nº Apólices",
  quotes: "Nº Cotações",
  conversion: "Conversão (%)",
};

const empty = { type: "monthly", metric: "premium", value: "", period_start: "", period_end: "" };

// Diálogo contextual: cria/edita uma meta para um alvo fixo (vendedor ou operador).
// level: "salesperson" | "operator" | "reseller"
// target: { id, name }
export default function MetaProducaoDialog({ open, onOpenChange, level, target, goal, onSaved }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (goal) {
        setForm({
          type: goal.type || "monthly",
          metric: goal.metric || "premium",
          value: String(goal.value ?? ""),
          period_start: goal.period_start || "",
          period_end: goal.period_end || "",
        });
      } else {
        setForm(empty);
      }
    }
  }, [open, goal]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    // Carimba a revenda dona da meta (mesma regra do cadastro de metas).
    const targetResellerId = level === "reseller" ? target?.id : target?.reseller_id || null;
    const data = {
      type: form.type,
      level,
      ...(targetResellerId ? { reseller_id: targetResellerId } : {}),
      metric: form.metric,
      target_id: target?.id,
      target_name: target?.name,
      value: parseFloat(form.value) || 0,
      period_start: form.period_start,
      period_end: form.period_end,
      status: "active",
    };
    try {
      if (goal) await base44.entities.Goal.update(goal.id, data);
      else await base44.entities.Goal.create(data);
      onSaved?.();
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">
            {goal ? "Editar Meta" : "Nova Meta"} — {target?.name || ""}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Periodicidade</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(typeLabels).map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Métrica</Label>
              <Select value={form.metric} onValueChange={(v) => set("metric", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(metricLabels).map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label className="text-xs">Valor da Meta</Label>
            <Input
              type="number"
              required
              value={form.value}
              onChange={(e) => set("value", e.target.value)}
              className="bg-muted/50"
              placeholder="Ex: 100000"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Início do Período</Label>
              <Input
                type="date"
                required
                value={form.period_start}
                onChange={(e) => set("period_start", e.target.value)}
                className="bg-muted/50"
              />
            </div>
            <div>
              <Label className="text-xs">Fim do Período</Label>
              <Input
                type="date"
                required
                value={form.period_end}
                onChange={(e) => set("period_end", e.target.value)}
                className="bg-muted/50"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}