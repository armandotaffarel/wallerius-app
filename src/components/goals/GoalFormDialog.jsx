import { useState, useEffect, useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { fetchVendedores } from "@/lib/salesCentralData";
import { fetchOperators } from "@/lib/operatorMetrics";
import { withRetry } from "@/lib/retry";
import GoalValueInput from "@/components/goals/GoalValueInput";

const typeLabels = { weekly: "Semanal", monthly: "Mensal", quarterly: "Trimestral", annual: "Anual" };
const levelLabels = { reseller: "Revenda", salesperson: "Vendedor", operator: "Operador" };
const metricLabels = {
  premium: "Prêmio (R$)",
  policies: "Nº Apólices",
  quotes: "Nº Cotações",
  conversion: "Conversão (%)",
  avg_commission: "Média de Comissão (%)",
};

// Métricas cujo valor é monetário (formatadas como R$ no campo de valor).
const CURRENCY_METRICS = ["premium"];
// Métricas cujo valor é percentual.
const PERCENT_METRICS = ["conversion", "avg_commission"];

const empty = {
  type: "quarterly",
  level: "salesperson",
  metrics: [],
  target_id: "",
  target_name: "",
  period_start: "",
  period_end: "",
  group_members: [],
};

// Diálogo de criação/edição de meta com vinculação real:
// - Vendedor/Revenda/Operador são selecionados de listas reais (não digitados).
// - Para Operador, define-se o "grupo de produções": vendedores e revendas que ele atende.
export default function GoalFormDialog({ open, onOpenChange, goal, onSaved }) {
  const { userRole } = useOutletContext() || {};
  // % de comissão não é oferecido nem exibido para revenda/vendedor.
  const canSeeCommission = !["admin_revenda", "revenda", "vendedor"].includes(userRole);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [vendedores, setVendedores] = useState([]);
  const [operators, setOperators] = useState([]);
  const [resellers, setResellers] = useState([]);

  useEffect(() => {
    if (!open) return;
    fetchVendedores().then(setVendedores);
    fetchOperators().then(setOperators);
    withRetry(() => base44.entities.Reseller.list("name", 500))
      .then(setResellers)
      .catch(() => setResellers([]));
  }, [open]);

  useEffect(() => {
    if (open) {
      if (goal) {
        // Compatibilidade: metas legadas têm metric/value únicos; novas têm metrics[].
        const metrics = Array.isArray(goal.metrics) && goal.metrics.length
          ? goal.metrics.map((m) => ({ metric: m.metric, value: String(m.value ?? "") }))
          : goal.metric ? [{ metric: goal.metric, value: String(goal.value ?? "") }] : [];
        setForm({
          type: goal.type || "quarterly",
          level: goal.level || "salesperson",
          metrics,
          target_id: goal.target_id || "",
          target_name: goal.target_name || "",
          period_start: goal.period_start || "",
          period_end: goal.period_end || "",
          group_members: Array.isArray(goal.group_members) ? goal.group_members : [],
        });
      } else {
        setForm(empty);
      }
    }
  }, [open, goal]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const targetOptions = useMemo(() => {
    if (form.level === "salesperson") {
      return vendedores.map((v) => ({
        id: v.email,
        name: v.nickname || v.display_name || v.full_name || v.email,
      }));
    }
    if (form.level === "operator") {
      return operators.map((o) => ({ id: o.email, name: o.name || o.email }));
    }
    return resellers.map((r) => ({ id: r.id, name: r.name }));
  }, [form.level, vendedores, operators, resellers]);

  const toggleMember = (type, id, name) => {
    setForm((f) => {
      const exists = f.group_members.find((m) => m.type === type && m.id === id);
      const members = exists
        ? f.group_members.filter((m) => !(m.type === type && m.id === id))
        : [...f.group_members, { type, id, name }];
      return { ...f, group_members: members };
    });
  };

  const isMember = (type, id) => form.group_members.some((m) => m.type === type && m.id === id);

  // Multi-seleção de métricas: cada métrica marcada gera um alvo independente.
  const toggleMetric = (metric) => {
    setForm((f) => {
      const exists = f.metrics.find((m) => m.metric === metric);
      const metrics = exists
        ? f.metrics.filter((m) => m.metric !== metric)
        : [...f.metrics, { metric, value: "" }];
      return { ...f, metrics };
    });
  };

  const setMetricValue = (metric, v) => {
    setForm((f) => ({
      ...f,
      metrics: f.metrics.map((m) => (m.metric === metric ? { ...m, value: v } : m)),
    }));
  };

  const isMetricOn = (metric) => form.metrics.some((m) => m.metric === metric);
  const metricValue = (metric) => form.metrics.find((m) => m.metric === metric)?.value ?? "";

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.target_id) return;
    if (form.metrics.length === 0) return;
    setSaving(true);
    const metrics = form.metrics
      .map((m) => ({ metric: m.metric, value: parseFloat(m.value) || 0 }))
      .filter((m) => m.value > 0 || m.metric === "conversion");
    // Carimba a revenda dona da meta: é o que permite cada revenda ver apenas as metas da própria carteira.
    const targetResellerId =
      form.level === "reseller"
        ? form.target_id
        : form.level === "salesperson"
          ? vendedores.find((v) => v.email === form.target_id)?.reseller_id || null
          : null;
    const data = {
      type: form.type,
      level: form.level,
      ...(targetResellerId ? { reseller_id: targetResellerId } : {}),
      metrics,
      // Compatibilidade: metric/value principais = primeira métrica.
      metric: metrics[0]?.metric || "premium",
      value: metrics[0]?.value || 0,
      target_id: form.target_id,
      target_name: form.target_name,
      period_start: form.period_start,
      period_end: form.period_end,
      group_members: form.level === "operator" ? form.group_members : [],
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
      <DialogContent className="bg-card border-border max-w-lg">
        <DialogHeader className="text-center items-center">
          <DialogTitle className="font-heading text-center">
            {goal ? "Editar Meta" : "Nova Meta"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-4 flex flex-col items-center text-center">
          <div className="grid grid-cols-2 gap-3 w-full">
            <div className="w-full text-center">
              <Label className="text-xs text-center">Periodicidade</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(typeLabels).map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-full text-center">
              <Label className="text-xs text-center">Nível</Label>
              <Select value={form.level} onValueChange={(v) => set("level", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(levelLabels).map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="w-full text-center">
            <Label className="text-xs text-center">
              {form.level === "operator" ? "Operador (produtor)" : form.level === "reseller" ? "Revenda" : "Vendedor"}
            </Label>
            <Select
              value={form.target_id}
              onValueChange={(v) => {
                const opt = targetOptions.find((o) => o.id === v);
                set("target_id", v);
                set("target_name", opt?.name || "");
              }}
            >
              <SelectTrigger className="bg-muted/50">
                <SelectValue placeholder={`Selecione ${form.level === "operator" ? "o operador" : form.level === "reseller" ? "a revenda" : "o vendedor"}`} />
              </SelectTrigger>
              <SelectContent>
                {targetOptions.map((o) => (
                  <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {form.level === "operator" && (
            <div className="w-full text-left border border-border rounded-md p-3 bg-muted/30">
              <p className="text-xs font-semibold mb-2 text-center">
                Grupo de Produções — vendedores e revendas que este operador atende
              </p>
              <p className="text-[11px] text-muted-foreground mb-2 text-center">
                A produção de cada integrante do grupo será somada para mensurar a meta deste operador.
              </p>
              <div className="max-h-40 overflow-y-auto kanban-scrollbar space-y-1">
                {vendedores.length > 0 && (
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mt-1">Vendedores</p>
                )}
                {vendedores.map((v) => {
                  const name = v.nickname || v.display_name || v.full_name || v.email;
                  const checked = isMember("vendedor", v.email);
                  return (
                    <label key={v.email} className="flex items-center gap-2 text-xs py-1 cursor-pointer hover:bg-accent/50 rounded px-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember("vendedor", v.email, name)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="truncate">{name}</span>
                    </label>
                  );
                })}
                {resellers.length > 0 && (
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mt-2">Revendas</p>
                )}
                {resellers.map((r) => {
                  const checked = isMember("revenda", r.id);
                  return (
                    <label key={r.id} className="flex items-center gap-2 text-xs py-1 cursor-pointer hover:bg-accent/50 rounded px-1">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMember("revenda", r.id, r.name)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="truncate">{r.name}</span>
                    </label>
                  );
                })}
                {vendedores.length === 0 && resellers.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-2">Carregando lista...</p>
                )}
              </div>
              {form.group_members.length > 0 && (
                <p className="text-[11px] text-muted-foreground mt-2 text-center">
                  {form.group_members.length} integrante(s) no grupo
                </p>
              )}
            </div>
          )}

          <div className="w-full text-left border border-border rounded-md p-3 bg-muted/30">
            <p className="text-xs font-semibold mb-2 text-center">Métricas (multi-seleção)</p>
            <p className="text-[11px] text-muted-foreground mb-2 text-center">
              Marque quantas métricas quiser. Cada uma gera um alvo e um realizado independentes no mesmo card.
            </p>
            <div className="space-y-2">
              {Object.entries(metricLabels)
                .filter(([v]) => canSeeCommission || v !== "avg_commission")
                .map(([v, l]) => {
                const on = isMetricOn(v);
                return (
                  <div key={v} className="rounded-md border border-border bg-card p-2">
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={on}
                        onChange={() => toggleMetric(v)}
                        className="h-3.5 w-3.5"
                      />
                      <span className="font-medium">{l}</span>
                    </label>
                    {on && (
                      <div className="mt-2 pl-6">
                        <Label className="text-[10px] text-muted-foreground">
                          Alvo{PERCENT_METRICS.includes(v) ? " (%)" : CURRENCY_METRICS.includes(v) ? "" : " (qtde)"}
                        </Label>
                        {CURRENCY_METRICS.includes(v) ? (
                          <GoalValueInput
                            value={Number(metricValue(v)) || 0}
                            onChange={(val) => setMetricValue(v, val)}
                            className="bg-muted/50 h-8 text-xs"
                          />
                        ) : (
                          <Input
                            type="number"
                            required
                            value={metricValue(v)}
                            onChange={(e) => setMetricValue(v, e.target.value)}
                            className="bg-muted/50 h-8 text-xs"
                            placeholder={PERCENT_METRICS.includes(v) ? "Ex: 80" : "Ex: 10"}
                          />
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 w-full">
            <div className="w-full text-center">
              <Label className="text-xs text-center">Início do Período</Label>
              <Input
                type="date"
                required
                value={form.period_start}
                onChange={(e) => set("period_start", e.target.value)}
                className="bg-muted/50"
              />
            </div>
            <div className="w-full text-center">
              <Label className="text-xs text-center">Fim do Período</Label>
              <Input
                type="date"
                required
                value={form.period_end}
                onChange={(e) => set("period_end", e.target.value)}
                className="bg-muted/50"
              />
            </div>
          </div>

          <div className="flex justify-center gap-2 pt-1 w-full">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || !form.target_id} className="bg-primary text-primary-foreground">
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}