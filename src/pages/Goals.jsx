import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { Plus, Target, TrendingUp, Edit, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useDeleteGuard } from "@/lib/DeleteGuardContext";

const typeLabels = { weekly: "Semanal", monthly: "Mensal", quarterly: "Trimestral", annual: "Anual" };
const levelLabels = { reseller: "Revenda", salesperson: "Vendedor", operator: "Operador" };
const metricLabels = { premium: "Prêmio (R$)", policies: "Nº Apólices", quotes: "Nº Cotações", conversion: "Taxa Conversão (%)" };

const emptyGoal = { type: "monthly", level: "reseller", metric: "premium", target_name: "", value: "", period_start: "", period_end: "" };

export default function Goals() {
  const { userRole } = useOutletContext();
  const { requestDeleteConfirmation } = useDeleteGuard();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyGoal);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const data = await base44.entities.Goal.list("-created_date", 100);
    setGoals(data);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const openNew = () => { setEditing(null); setForm(emptyGoal); setOpen(true); };
  const openEdit = (g) => { setEditing(g); setForm({ ...g, value: g.value?.toString() || "" }); setOpen(true); };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    const data = { ...form, value: parseFloat(form.value) || 0 };
    if (editing) await base44.entities.Goal.update(editing.id, data);
    else await base44.entities.Goal.create(data);
    await load();
    setSaving(false);
    setOpen(false);
  };

  const handleDelete = async (id) => {
    requestDeleteConfirmation(async () => { await base44.entities.Goal.delete(id); load(); });
  };

  const getPct = (g) => {
    if (!g.value || !g.achieved) return 0;
    return Math.min(100, Math.round((g.achieved / g.value) * 100));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Metas</h1>
          <p className="text-sm text-muted-foreground mt-1">{goals.length} metas cadastradas</p>
        </div>
        {(userRole === "master" || userRole === "admin_revenda") && (
          <Button onClick={openNew} className="bg-primary text-primary-foreground">
            <Plus className="h-4 w-4 mr-2" /> Nova Meta
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : goals.length === 0 ? (
        <div className="bg-card border border-border rounded-xl p-12 text-center">
          <Target className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Nenhuma meta cadastrada ainda</p>
          {(userRole === "master" || userRole === "admin_revenda") && (
            <Button onClick={openNew} className="mt-4 bg-primary text-primary-foreground">Criar primeira meta</Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {goals.map(g => {
            const pct = getPct(g);
            const ok = pct >= 100;
            return (
              <div key={g.id} className="bg-card border border-border rounded-xl p-5 hover:border-primary/30 transition-all">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">{typeLabels[g.type]}</span>
                      <span className="text-[10px] text-muted-foreground">{levelLabels[g.level]}</span>
                    </div>
                    <p className="text-sm font-semibold text-foreground">{g.target_name || "Sem nome"}</p>
                    <p className="text-xs text-muted-foreground">{metricLabels[g.metric]}</p>
                  </div>
                  {(userRole === "master" || userRole === "admin_revenda") && (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(g)}><Edit className="h-3.5 w-3.5" /></Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => handleDelete(g.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                    </div>
                  )}
                </div>

                <div className="flex items-end justify-between mb-2">
                  <div>
                    <p className="text-[11px] text-muted-foreground">Realizado</p>
                    <p className="text-base font-heading font-bold text-foreground">
                      {g.metric === "premium" ? `R$ ${(g.achieved || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : (g.achieved || 0)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">Meta</p>
                    <p className="text-base font-heading font-bold text-muted-foreground">
                      {g.metric === "premium" ? `R$ ${(g.value || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : (g.value || 0)}
                    </p>
                  </div>
                  <div className={`text-2xl font-heading font-bold ${ok ? "text-secondary" : pct >= 80 ? "text-chart-3" : "text-foreground"}`}>
                    {pct}%
                  </div>
                </div>

                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${ok ? "bg-secondary" : pct >= 80 ? "bg-chart-3" : "bg-primary"}`} style={{ width: `${pct}%` }} />
                </div>

                {g.period_start && g.period_end && (
                  <p className="text-[10px] text-muted-foreground mt-2">
                    {new Date(g.period_start).toLocaleDateString("pt-BR")} → {new Date(g.period_end).toLocaleDateString("pt-BR")}
                  </p>
                )}

                {ok && <p className="text-xs font-semibold text-secondary mt-2">🎉 Meta atingida!</p>}
                {!ok && pct >= 80 && <p className="text-xs text-chart-3 mt-2">⚠️ Quase lá! Faltam {100 - pct}%</p>}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-border max-w-md">
          <DialogHeader className="text-center items-center">
            <DialogTitle className="font-heading text-center">{editing ? "Editar Meta" : "Nova Meta"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4 flex flex-col items-center text-center">
            <div className="grid grid-cols-2 gap-3">
              <div className="w-full text-center">
                <Label className="text-xs text-center">Periodicidade</Label>
                <Select value={form.type} onValueChange={v => set("type", v)}>
                  <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(typeLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-full text-center">
                <Label className="text-xs text-center">Nível</Label>
                <Select value={form.level} onValueChange={v => set("level", v)}>
                  <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(levelLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="w-full text-center">
              <Label className="text-xs text-center">Nome (Revenda ou Vendedor)</Label>
              <Input value={form.target_name} onChange={e => set("target_name", e.target.value)} className="bg-muted/50" placeholder="Ex: IRRICAMPO ou João Silva" />
            </div>
            <div className="w-full text-center">
              <Label className="text-xs text-center">Tipo de Métrica</Label>
              <Select value={form.metric} onValueChange={v => set("metric", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(metricLabels).map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="w-full text-center">
              <Label className="text-xs text-center">Valor da Meta</Label>
              <Input type="number" required value={form.value} onChange={e => set("value", e.target.value)} className="bg-muted/50" placeholder="Ex: 100000" />
            </div>
            <div className="grid grid-cols-2 gap-3 w-full">
              <div className="w-full text-center">
                <Label className="text-xs text-center">Início do Período</Label>
                <Input type="date" required value={form.period_start} onChange={e => set("period_start", e.target.value)} className="bg-muted/50" />
              </div>
              <div className="w-full text-center">
                <Label className="text-xs text-center">Fim do Período</Label>
                <Input type="date" required value={form.period_end} onChange={e => set("period_end", e.target.value)} className="bg-muted/50" />
              </div>
            </div>
            <div className="flex justify-center gap-2 pt-1">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : "Salvar"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}