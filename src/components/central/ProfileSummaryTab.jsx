import { useState, useEffect, useMemo } from "react";
import { ClipboardList, MessageSquare, Star, Plus, ArrowRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { fmtBRL } from "@/lib/salesCentralData";

const COMPETENCIES = [
  { key: "comunicacao", label: "Comunicação" },
  { key: "prospeccao", label: "Prospecção" },
  { key: "organizacao", label: "Organização" },
  { key: "conhecimento_tecnico", label: "Conhecimento Técnico" },
  { key: "conducao_objecoes", label: "Condução de Objeções" },
  { key: "negociacao", label: "Negociação" },
  { key: "follow_up", label: "Follow-up" },
  { key: "autonomia", label: "Autonomia" },
  { key: "senso_urgencia", label: "Senso de Urgência" },
  { key: "relacionamento", label: "Relacionamento" },
];

export default function ProfileSummaryTab({ vendedor, base, metric, opps, tasks, clients, isVendedor, canSeeCommission = false }) {
  const [coaching, setCoaching] = useState([]);
  const [newAction, setNewAction] = useState("");
  const [newIndicator, setNewIndicator] = useState("");
  const [newDue, setNewDue] = useState("");
  const [newOrientation, setNewOrientation] = useState("");
  const [newScore, setNewScore] = useState("");
  const [newComment, setNewComment] = useState("");
  const [competency, setCompetency] = useState(COMPETENCIES[0].key);
  const { toast } = useToast();

  useEffect(() => {
    base44.entities.SalesCoaching.filter({ vendedor_email: vendedor.email }, "-created_date", 50).then(setCoaching).catch(() => {});
  }, [vendedor.email]);

  const planActions = coaching.filter((c) => c.type === "plan_action" && c.status !== "concluida");
  const orientations = coaching.filter((c) => c.type === "orientation");
  const competencies = coaching.filter((c) => c.type === "competency");

  const openOpps = opps.filter((o) => !["won", "lost"].includes(o.stage));
  const overdueTasks = tasks.filter((t) => !t.completed && t.due_date && new Date(t.due_date) < new Date());

  const addAction = async () => {
    if (!newAction.trim()) return;
    try {
      const created = await base44.entities.SalesCoaching.create({
        type: "plan_action",
        vendedor_email: vendedor.email,
        vendedor_name: vendedor.nickname || vendedor.full_name,
        action: newAction,
        indicator: newIndicator,
        due_date: newDue || null,
        status: "em_andamento",
        priority: "media",
      });
      setCoaching((prev) => [created, ...prev]);
      setNewAction(""); setNewIndicator(""); setNewDue("");
      toast({ title: "Plano de ação adicionado" });
    } catch (e) {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    }
  };

  const addOrientation = async () => {
    if (!newOrientation.trim()) return;
    try {
      const created = await base44.entities.SalesCoaching.create({
        type: "orientation",
        vendedor_email: vendedor.email,
        vendedor_name: vendedor.nickname || vendedor.full_name,
        action: newOrientation,
        status: "em_andamento",
      });
      setCoaching((prev) => [created, ...prev]);
      setNewOrientation("");
      toast({ title: "Orientação registrada" });
    } catch (e) {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    }
  };

  const addCompetency = async () => {
    if (!newScore) return;
    try {
      const created = await base44.entities.SalesCoaching.create({
        type: "competency",
        vendedor_email: vendedor.email,
        vendedor_name: vendedor.nickname || vendedor.full_name,
        competency,
        score: Number(newScore),
        comment: newComment,
      });
      setCoaching((prev) => [created, ...prev]);
      setNewScore(""); setNewComment("");
      toast({ title: "Avaliação registrada" });
    } catch (e) {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    }
  };

  const completeAction = async (id) => {
    await base44.entities.SalesCoaching.update(id, { status: "concluida" });
    setCoaching((prev) => prev.map((c) => (c.id === id ? { ...c, status: "concluida" } : c)));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Plano de Ação */}
      <div className="bg-card border border-border rounded-xl shadow-soft p-4">
        <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><ClipboardList className="h-4 w-4 text-primary" /> Plano de Ação</h3>
        <div className="space-y-2 mb-3">
          {planActions.map((a) => (
            <div key={a.id} className="flex items-start gap-2 bg-muted/30 rounded-lg p-2.5">
              <button onClick={() => completeAction(a.id)} className="mt-0.5 h-4 w-4 rounded border border-border hover:bg-secondary/20 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{a.action}</p>
                {a.indicator && <p className="text-[11px] text-muted-foreground mt-0.5">Indicador: {a.indicator}</p>}
                {a.due_date && <p className="text-[11px] text-chart-3">Prazo: {new Date(a.due_date).toLocaleDateString("pt-BR")}</p>}
              </div>
            </div>
          ))}
          {planActions.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">Sem planos de ação abertos.</p>}
        </div>
        <div className="space-y-2 border-t border-border pt-3">
          <Input value={newAction} onChange={(e) => setNewAction(e.target.value)} placeholder="Nova ação..." className="h-8 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <Input value={newIndicator} onChange={(e) => setNewIndicator(e.target.value)} placeholder="Indicador" className="h-8 text-sm" />
            <Input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} className="h-8 text-sm" />
          </div>
          <Button onClick={addAction} size="sm" className="w-full h-8"><Plus className="h-3.5 w-3.5" /> Adicionar Ação</Button>
        </div>
      </div>

      {/* Diagnóstico + Oportunidades */}
      <div className="space-y-4">
        <div className="bg-card border border-border rounded-xl shadow-soft p-4">
          <h3 className="text-sm font-heading font-semibold mb-3">Diagnóstico do Mês</h3>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <DiagRow label="Prêmio" value={fmtBRL(metric?.premium || 0)} />
            {canSeeCommission && <DiagRow label="Comissão" value={fmtBRL(metric?.commission || 0)} />}
            <DiagRow label="Negócios fechados" value={String(metric?.closedDeals || 0)} />
            <DiagRow label="Conversão" value={`${metric?.conversion || 0}%`} />
            <DiagRow label="Pipeline aberto" value={fmtBRL(metric?.pipelineValue || 0)} />
            <DiagRow label="Atividades vencidas" value={String(metric?.overdueTasks || 0)} tone={metric?.overdueTasks > 0 ? "red" : "default"} />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl shadow-soft p-4">
          <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2">Oportunidades em Aberto ({openOpps.length})</h3>
          <div className="space-y-2 max-h-[200px] overflow-y-auto kanban-scrollbar">
            {openOpps.slice(0, 6).map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-2 text-sm py-1.5 border-b border-border/40 last:border-0">
                <span className="truncate">{o.client_name}</span>
                <span className="text-[11px] text-muted-foreground capitalize shrink-0">{o.stage}</span>
              </div>
            ))}
            {openOpps.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">Sem oportunidades em aberto.</p>}
          </div>
        </div>
      </div>

      {/* Orientações do Gestor */}
      <div className="bg-card border border-border rounded-xl shadow-soft p-4">
        <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><MessageSquare className="h-4 w-4 text-chart-4" /> Orientações do Gestor</h3>
        <div className="space-y-2 mb-3">
          {orientations.map((o) => (
            <div key={o.id} className="bg-muted/30 rounded-lg p-2.5 text-sm">{o.action}</div>
          ))}
          {orientations.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">Sem orientações registradas.</p>}
        </div>
        <div className="flex gap-2 border-t border-border pt-3">
          <Input value={newOrientation} onChange={(e) => setNewOrientation(e.target.value)} placeholder="Nova orientação..." className="h-8 text-sm" />
          <Button onClick={addOrientation} size="sm" className="h-8"><Plus className="h-3.5 w-3.5" /></Button>
        </div>
      </div>

      {/* Avaliação de Competências */}
      <div className="bg-card border border-border rounded-xl shadow-soft p-4">
        <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><Star className="h-4 w-4 text-chart-3" /> Avaliação de Competências</h3>
        <div className="space-y-2 mb-3">
          {competencies.map((c) => (
            <div key={c.id} className="flex items-center justify-between gap-2">
              <span className="text-sm">{COMPETENCIES.find((x) => x.key === c.competency)?.label || c.competency}</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} className={`h-3.5 w-3.5 ${n <= c.score ? "fill-chart-3 text-chart-3" : "text-muted-foreground/30"}`} />
                ))}
              </div>
            </div>
          ))}
          {competencies.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">Sem avaliações registradas.</p>}
        </div>
        <div className="space-y-2 border-t border-border pt-3">
          <select value={competency} onChange={(e) => setCompetency(e.target.value)} className="w-full h-8 rounded-md border border-input bg-card px-2 text-sm">
            {COMPETENCIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
          <div className="flex gap-2">
            <select value={newScore} onChange={(e) => setNewScore(e.target.value)} className="h-8 rounded-md border border-input bg-card px-2 text-sm">
              <option value="">Nota...</option>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <Input value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Comentário" className="h-8 text-sm flex-1" />
            <Button onClick={addCompetency} size="sm" className="h-8"><Plus className="h-3.5 w-3.5" /></Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DiagRow({ label, value, tone }) {
  const cls = { red: "text-destructive", default: "text-foreground" };
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium ${cls[tone] || cls.default}`}>{value}</span>
    </div>
  );
}