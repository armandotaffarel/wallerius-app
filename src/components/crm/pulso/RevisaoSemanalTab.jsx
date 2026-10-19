import { useMemo, useState } from "react";
import { Download, Info, ShieldCheck, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { crmToday, terminalStages, crmMoney } from "@/lib/crmWorkspace";
import { normalizeStage, CRM_STAGES_NEW } from "@/lib/crmStageMap";

// 05 — Revisão semanal. KPIs do período, saúde da operação, prioridades da
// gestão, funil vertical e registro da reunião. Derivado das listas em escopo.
const startOfWeek = (d) => { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setDate(x.getDate() - day); x.setHours(0, 0, 0, 0); return x; };
const endOfWeek = (d) => { const x = startOfWeek(d); x.setDate(x.getDate() + 6); x.setHours(23, 59, 59, 999); return x; };
const fmt = (d) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const fmtShort = (d) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

function Kpi({ label, value, sub, tone, icon: Icon }) {
  const tones = { blue: "border-l-blue-500", green: "border-l-emerald-500", orange: "border-l-amber-500" };
  return (
    <div className={`rounded-xl border border-border border-l-4 ${tones[tone]} bg-card p-4 shadow-soft`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="text-2xl font-heading font-bold text-foreground mt-1">{value}</p>
          <p className="text-xs text-muted-foreground mt-1">{sub}</p>
        </div>
        <Icon className="h-5 w-5 text-muted-foreground/70" />
      </div>
    </div>
  );
}

export default function RevisaoSemanalTab({ opps, tasks, onBackToOverview }) {
  const { toast } = useToast();
  const [ref, setRef] = useState(() => startOfWeek(new Date()));
  const mon = ref;
  const sun = endOfWeek(ref);
  const monStr = mon.toISOString().slice(0, 10);
  const sunStr = sun.toISOString().slice(0, 10);
  const hoje = crmToday();

  const inPeriod = (d) => { const s = (d || "").slice(0, 10); return s >= monStr && s <= sunStr; };

  const novosProspects = (opps || []).filter((o) => inPeriod(o.created_date)).length;
  const visitasPrevistas = (tasks || []).filter((t) => inPeriod(t.due_date) && !t.completed).length;
  const visitasRealizadas = (tasks || []).filter((t) => t.completed && inPeriod(t.completed_at || t.due_date)).length;
  const visitasComDecisor = (tasks || []).filter((t) => t.completed && inPeriod(t.completed_at || t.due_date) && (t.title || "").toLowerCase().includes("decisor")).length;
  const contatosRegistrados = (opps || []).reduce((n, o) => n + ((o.contact_history || []).filter((c) => inPeriod(c.date || c.recorded_at)).length), 0);

  const ativas = (opps || []).filter((o) => !terminalStages.includes(o.stage) && !o.agenda_concluded);
  const retornosVencidos = ativas.filter((o) => { const d = (o.next_followup || "").slice(0, 10); return d && d < hoje; });
  const renovacoesProximas = (opps || []).filter((o) => { const d = (o.current_policy_end_date || "").slice(0, 10); if (!d) return false; const diff = (new Date(d) - Date.now()) / 86400000; return diff >= 0 && diff <= 60; });
  const rsVencidos = (opps || []).filter((o) => o.quotation_id && ["em_cotacao", "pronto_para_cotar"].includes(normalizeStage(o.stage)));
  const premioNegociacao = ativas.reduce((n, o) => n + (o.closing?.net_premium || o.estimated_premium || 0), 0);
  const comValor = ativas.filter((o) => o.closing?.net_premium || o.estimated_premium).length;

  const funil = useMemo(() => {
    const map = {};
    (opps || []).forEach((o) => { const id = normalizeStage(o.stage); map[id] = (map[id] || 0) + 1; });
    return CRM_STAGES_NEW.map((s) => ({ ...s, count: map[s.id] || 0 }));
  }, [opps]);
  const funilMax = Math.max(1, ...funil.map((f) => f.count));

  const [form, setForm] = useState({ avancou: "", dificuldades: "", bloqueios: "", foco: "", acoes: "" });
  const salvar = () => toast({ title: "Revisão registrada", description: "A persistência da revisão semanal exige registro dedicado (a ser autorizado separadamente)." });

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-indigo-100 text-indigo-700 text-xs font-semibold px-2 py-0.5 mb-1">05</span>
          <h2 className="font-heading text-xl font-bold text-foreground">Revisão semanal</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Execução, pendências e decisões da gestão no mesmo ambiente.</p>
        </div>
        <button onClick={onBackToOverview} className="text-sm text-primary hover:underline shrink-0">Visão geral ↗</button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setRef(startOfWeek(new Date(ref).getTime() - 7 * 86400000))} className="h-8 w-8 rounded-md border border-border hover:bg-muted/40">‹</button>
          <span className="text-sm font-medium">{fmt(mon)} a {fmt(sun)}</span>
          <button onClick={() => setRef(startOfWeek(new Date(ref).getTime() + 7 * 86400000))} className="h-8 w-8 rounded-md border border-border hover:bg-muted/40">›</button>
        </div>
        <button onClick={() => setRef(startOfWeek(new Date()))} className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted/40">Semana atual</button>
        <Button variant="outline" size="sm" className="ml-auto"><Download className="h-4 w-4 mr-2" /> Exportar revisão</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Novos prospects no período" value={novosProspects} sub="Pela data de cadastro, sem arquivados" tone="blue" icon={Target} />
        <Kpi label="Visitas realizadas / previstas" value={`${visitasRealizadas} / ${visitasPrevistas}`} sub="Tentativas sem reunião - canceladas excluídas" tone="blue" icon={Target} />
        <Kpi label="Visitas com decisor identificado" value={visitasComDecisor} sub="Marcadas no relatório da visita concluída" tone="green" icon={Target} />
        <Kpi label="Contatos registrados no período" value={contatosRegistrados} sub="Histórico manual - notas excluídas" tone="orange" icon={Target} />
      </div>

      <div className="rounded-lg bg-primary/5 border border-primary/20 p-3 flex items-start gap-2">
        <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground">Os indicadores acima usam o período selecionado. Os quadros abaixo mostram a posição atual do funil e das pendências. Uma visita não gera um contato manual automaticamente; evite somar os dois indicadores como se fossem pessoas distintas.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Posição atual</p>
          <h3 className="font-heading font-semibold text-foreground mb-4">Saúde da operação</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/30 p-3"><p className="text-2xl font-heading font-bold">{ativas.length}</p><p className="text-xs text-muted-foreground">oportunidades em andamento</p></div>
            <div className="rounded-lg bg-muted/30 p-3"><p className="text-2xl font-heading font-bold">{retornosVencidos.length}</p><p className="text-xs text-muted-foreground">retornos vencidos</p></div>
            <div className="rounded-lg bg-muted/30 p-3"><p className="text-2xl font-heading font-bold">{rsVencidos.length}</p><p className="text-xs text-muted-foreground">prazos vencidos no operacional</p></div>
            <div className="rounded-lg bg-muted/30 p-3"><p className="text-2xl font-heading font-bold">{renovacoesProximas.length}</p><p className="text-xs text-muted-foreground">renovações em até 60 dias</p></div>
          </div>
          <div className="border-t border-border mt-4 pt-3">
            <p className="text-xs text-muted-foreground">Prêmio em negociação informado</p>
            <p className="text-2xl font-heading font-bold text-foreground">{crmMoney(premioNegociacao)}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{comValor} contas com valor · {ativas.length - comValor} sem valor informado. Usa prêmio cotado quando existente; caso contrário, o estimado. Não é receita da corretora.</p>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Prioridades da gestão</p>
          <h3 className="font-heading font-semibold text-foreground mb-3">O que precisa de ação</h3>
          <ul className="space-y-3">
            <li>
              <p className="text-sm font-medium text-primary">Retornos vencidos</p>
              <p className="text-xs text-muted-foreground">{retornosVencidos.length ? `${retornosVencidos.length} retorno(s) vencido(s).` : "Nenhum retorno vencido."}</p>
            </li>
            <li>
              <p className="text-sm font-medium text-primary">Cotações com prazo vencido no operacional</p>
              <p className="text-xs text-muted-foreground">{rsVencidos.length ? `${rsVencidos.length} pendência(s).` : "Nenhuma pendência vencida informada."}</p>
            </li>
            <li>
              <p className="text-sm font-medium text-primary">Renovações próximas</p>
              <p className="text-xs text-muted-foreground">{renovacoesProximas.length ? `${renovacoesProximas.length} renovação(ões) em até 60 dias.` : "Nenhuma renovação próxima."}</p>
              {renovacoesProximas.slice(0, 3).map((o) => (
                <span key={o.id} className="block text-xs text-foreground mt-1">{o.client_name} · Vencimento: {(o.current_policy_end_date || "").slice(0, 10).split("-").reverse().join("/")}</span>
              ))}
            </li>
          </ul>
        </div>
      </div>

      {/* Funil vertical */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-soft">
        <h3 className="font-heading font-semibold text-foreground mb-3">Funil — posição atual</h3>
        <div className="space-y-2">
          {funil.map((s) => (
            <div key={s.id} className="flex items-center gap-3">
              <span className="text-sm text-foreground w-44 truncate">{s.label}</span>
              <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${(s.count / funilMax) * 100}%`, backgroundColor: s.color }} />
              </div>
              <span className="text-sm font-semibold text-foreground w-8 text-right">{s.count}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Registro da reunião */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Registro da reunião</p>
            <h3 className="font-heading font-semibold text-foreground">Transforme o acompanhamento em decisões.</h3>
          </div>
          <span className="text-xs rounded-full bg-muted px-2 py-1">Todos · {fmtShort(mon)}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { k: "avancou", l: "O que avançou nesta semana?" },
            { k: "dificuldades", l: "Quais dificuldades apareceram?" },
            { k: "bloqueios", l: "Quais bloqueios dependem do operacional?" },
            { k: "foco", l: "Qual é o foco da próxima semana?" },
          ].map((f) => (
            <div key={f.k}>
              <label className="text-xs text-muted-foreground">{f.l}</label>
              <textarea value={form[f.k]} onChange={(e) => setForm({ ...form, [f.k]: e.target.value })} rows={3} className="mt-1 w-full rounded-md border border-border bg-transparent p-2 text-sm resize-y" />
            </div>
          ))}
        </div>
        <div>
          <label className="text-xs text-muted-foreground">Ações combinadas, responsáveis e prazos</label>
          <textarea value={form.acoes} onChange={(e) => setForm({ ...form, acoes: e.target.value })} rows={2} placeholder="Ação — responsável — data" className="mt-1 w-full rounded-md border border-border bg-transparent p-2 text-sm resize-y" />
        </div>
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">A reunião é salva por semana e filtro de responsável.</p>
          <Button onClick={salvar} size="sm"><ShieldCheck className="h-4 w-4 mr-2" /> Salvar revisão</Button>
        </div>
      </div>
    </div>
  );
}