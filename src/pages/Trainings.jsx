import { useState, useEffect } from "react";
import { useOutletContext } from "react-router-dom";
import { GraduationCap, BookOpen, Video, FileText, CheckCircle2, Lock, Play, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import TrainingAdvisorChat from "@/components/trainings/TrainingAdvisorChat";

const TRAILS = [
  { id: "onboarding", label: "🚀 Onboarding do Vendedor", desc: "Obrigatória para novos vendedores", color: "bg-primary/10 text-primary border-primary/20" },
  { id: "rural_basics", label: "🌾 Fundamentos do Seguro Rural", desc: "Conceitos essenciais para o produtor", color: "bg-secondary/10 text-secondary border-secondary/20" },
  { id: "sales_techniques", label: "🎯 Técnicas de Venda", desc: "SPIN Selling, objeções e fechamento", color: "bg-chart-3/10 text-chart-3 border-chart-3/20" },
  { id: "portfolio_management", label: "📋 Gestão de Carteira", desc: "Renovações, cross-sell, CRM diário", color: "bg-chart-4/10 text-chart-4 border-chart-4/20" },
];

const MOCK_MODULES = [
  { id: "m1", trail: "onboarding", title: "O que é seguro rural e como funciona", type: "video", order: 1, points: 10, duration_min: 12 },
  { id: "m2", trail: "onboarding", title: "Como usar a plataforma Wallerius Agro OS", type: "text", order: 2, points: 10, duration_min: 8 },
  { id: "m3", trail: "onboarding", title: "Produtos Wallerius Agro explicados", type: "pdf", order: 3, points: 15, duration_min: 20 },
  { id: "m4", trail: "onboarding", title: "Como vender para produtor de pivô", type: "quiz", order: 4, points: 20, duration_min: 10 },
  { id: "m5", trail: "rural_basics", title: "LMI, franquia e prêmio — conceitos básicos", type: "text", order: 1, points: 10, duration_min: 15 },
  { id: "m6", trail: "rural_basics", title: "Modalidades: Multirrisco, Riscos Nomeados, Granizo, Custeio", type: "video", order: 2, points: 15, duration_min: 18 },
  { id: "m7", trail: "rural_basics", title: "O que é o PSR e como solicitar", type: "text", order: 3, points: 10, duration_min: 10 },
  { id: "m8", trail: "rural_basics", title: "Principais seguradoras e diferenças", type: "pdf", order: 4, points: 10, duration_min: 12 },
  { id: "m9", trail: "sales_techniques", title: "Método SPIN Selling no agro", type: "video", order: 1, points: 15, duration_min: 20 },
  { id: "m10", trail: "sales_techniques", title: "Como contornar objeções (PROAGRO, custo)", type: "text", order: 2, points: 15, duration_min: 15 },
  { id: "m11", trail: "sales_techniques", title: "Abordagem para donos de pivô", type: "video", order: 3, points: 20, duration_min: 18 },
  { id: "m12", trail: "portfolio_management", title: "Renovações: como e quando abordar", type: "text", order: 1, points: 10, duration_min: 12 },
  { id: "m13", trail: "portfolio_management", title: "Cross-sell por perfil de cliente", type: "quiz", order: 2, points: 20, duration_min: 10 },
];

const typeIcons = { video: Video, text: BookOpen, pdf: FileText, quiz: Star };
const typeLabels = { video: "Vídeo", text: "Leitura", pdf: "PDF", quiz: "Quiz" };

export default function Trainings() {
  const { user } = useOutletContext();
  const [progress, setProgress] = useState([]);
  const [activeTrail, setActiveTrail] = useState("onboarding");

  useEffect(() => {
    if (!user?.email) return;
    base44.entities.TrainingProgress.filter({ user_email: user.email }).then(setProgress).catch(() => {});
  }, [user]);

  const getProgress = (moduleId) => progress.find(p => p.module_id === moduleId);
  const isCompleted = (moduleId) => getProgress(moduleId)?.status === "completed";

  const trailModules = MOCK_MODULES.filter(m => m.trail === activeTrail).sort((a, b) => a.order - b.order);
  const trailDone = trailModules.filter(m => isCompleted(m.id)).length;
  const trailPct = trailModules.length ? Math.round((trailDone / trailModules.length) * 100) : 0;
  const totalPoints = progress.reduce((s, p) => s + (p.score || 0), 0);

  const handleStart = async (module) => {
    const existing = getProgress(module.id);
    if (existing) return;
    await base44.entities.TrainingProgress.create({
      user_email: user.email, user_name: user.full_name,
      module_id: module.id, trail: module.trail, status: "in_progress", score: 0
    });
    const data = await base44.entities.TrainingProgress.filter({ user_email: user.email });
    setProgress(data);
  };

  const handleComplete = async (module) => {
    const existing = getProgress(module.id);
    if (existing) {
      await base44.entities.TrainingProgress.update(existing.id, { status: "completed", score: module.points, completed_at: new Date().toISOString() });
    } else {
      await base44.entities.TrainingProgress.create({
        user_email: user.email, user_name: user.full_name,
        module_id: module.id, trail: module.trail, status: "completed", score: module.points, completed_at: new Date().toISOString()
      });
    }
    const data = await base44.entities.TrainingProgress.filter({ user_email: user.email });
    setProgress(data);
  };

  const isLocked = (module) => {
    if (module.order === 1) return false;
    const prev = trailModules.find(m => m.order === module.order - 1);
    return prev && !isCompleted(prev.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-heading font-bold text-foreground">Treinamentos</h1>
          <p className="text-sm text-muted-foreground mt-1">Aprenda e ganhe pontos — {totalPoints} pts acumulados</p>
        </div>
        <div className="flex items-center gap-2 bg-chart-3/10 border border-chart-3/20 rounded-lg px-4 py-2">
          <Star className="h-4 w-4 text-chart-3" />
          <span className="text-sm font-bold text-chart-3">{totalPoints} pontos</span>
        </div>
      </div>

      {/* Trilhas */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {TRAILS.map(t => {
          const mods = MOCK_MODULES.filter(m => m.trail === t.id);
          const done = mods.filter(m => isCompleted(m.id)).length;
          const pct = mods.length ? Math.round((done / mods.length) * 100) : 0;
          return (
            <button key={t.id} onClick={() => setActiveTrail(t.id)}
              className={`text-left p-4 rounded-xl border transition-all ${activeTrail === t.id ? "border-primary/40 bg-primary/10" : "bg-card border-border hover:border-primary/20"}`}>
              <p className="text-sm font-semibold text-foreground mb-1">{t.label}</p>
              <p className="text-[11px] text-muted-foreground mb-2">{t.desc}</p>
              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-secondary rounded-full" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">{done}/{mods.length} concluídos</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Módulos da trilha ativa */}
        <div className="xl:col-span-2 bg-card border border-border rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-foreground">{TRAILS.find(t => t.id === activeTrail)?.label}</h3>
            <span className="text-xs text-muted-foreground">{trailDone}/{trailModules.length} concluídos • {trailPct}%</span>
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden mb-5">
            <div className="h-full bg-secondary rounded-full transition-all" style={{ width: `${trailPct}%` }} />
          </div>
          <div className="space-y-3">
            {trailModules.map(m => {
              const Icon = typeIcons[m.type] || BookOpen;
              const done = isCompleted(m.id);
              const inProg = getProgress(m.id)?.status === "in_progress";
              const locked = isLocked(m);
              return (
                <div key={m.id} className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${done ? "bg-secondary/5 border-secondary/20" : locked ? "opacity-50 border-border" : "border-border hover:border-primary/20"}`}>
                  <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${done ? "bg-secondary/20" : locked ? "bg-muted" : "bg-primary/10"}`}>
                    {locked ? <Lock className="h-4 w-4 text-muted-foreground" /> : done ? <CheckCircle2 className="h-4 w-4 text-secondary" /> : <Icon className="h-4 w-4 text-primary" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium ${done ? "text-foreground/70 line-through" : "text-foreground"}`}>{m.title}</p>
                    <p className="text-[11px] text-muted-foreground">{typeLabels[m.type]} • {m.duration_min} min • {m.points} pts</p>
                  </div>
                  {!locked && !done && (
                    <Button size="sm" className={inProg ? "bg-chart-3 text-white hover:bg-chart-3/90" : "bg-primary text-primary-foreground"} onClick={() => inProg ? handleComplete(m) : handleStart(m)}>
                      {inProg ? <><CheckCircle2 className="h-3.5 w-3.5 mr-1" />Concluir</> : <><Play className="h-3.5 w-3.5 mr-1" />Iniciar</>}
                    </Button>
                  )}
                  {done && <span className="text-xs text-secondary font-semibold shrink-0">+{m.points} pts</span>}
                </div>
              );
            })}
          </div>
        </div>

        <TrainingAdvisorChat user={user} />
      </div>
    </div>
  );
}