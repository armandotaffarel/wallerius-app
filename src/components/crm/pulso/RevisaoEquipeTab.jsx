import { useEffect, useMemo, useState } from "react";
import { Download, Info, Target, MapPin, Phone, FileText, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { crmToday, terminalStages } from "@/lib/crmWorkspace";
import { normalizeStage, stageLabel } from "@/lib/crmStageMap";
import { startOfWeek } from "@/components/crm/pulso/AgendaEquipeTab";

const dateStr = (d) => d.toISOString().slice(0, 10);
const fmt = (d) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const sameUser = (entryUserName, label) => !!(entryUserName && label && entryUserName.trim().toLowerCase() === label.trim().toLowerCase());

// Revisão semanal por vendedor. Cada número abre os registros que o compõem,
// mantendo o mesmo vendedor e período. Critérios explícitos por indicador.
export default function RevisaoEquipeTab({ opps, tasks, weekRef, setWeekRef, seller, vendedorOptions, onBackToOverview }) {
  const { toast } = useToast();
  const mon = weekRef;
  const sun = new Date(weekRef.getTime() + 6 * 86400000);
  const monStr = dateStr(mon), sunStr = dateStr(sun);
  const today = crmToday();
  const inPeriod = (d) => { const s = (d || "").slice(0, 10); return s >= monStr && s <= sunStr; };
  const [drill, setDrill] = useState(null); // { metric, email, label, records, kind }
  const [form, setForm] = useState({ avancou: "", dificuldades: "", foco: "", acoes: "" });
  // Ao trocar o vendedor ou a semana, o detalhe aberto de outro vendedor/período
  // deixa de fazer sentido — limpa para só aparecer o do vendedor selecionado.
  useEffect(() => { setDrill(null); }, [seller, weekRef]);

  const rows = useMemo(() => {
    if (seller) { const v = vendedorOptions.find((x) => x.email === seller); return [{ email: seller, label: v?.label || seller }]; }
    return vendedorOptions.map((v) => ({ email: v.email, label: v.label }));
  }, [seller, vendedorOptions]);

  const metricsFor = (v) => {
    const oppsV = (opps || []).filter((o) => o.salesperson_email === v.email);
    const tasksV = (tasks || []).filter((t) => t.assignee_email === v.email);
    // Leads novos: created_date na semana, sem rascunho
    const leadsNovos = oppsV.filter((o) => !o.is_draft && inPeriod(o.created_date));
    // Visitas previstas: tarefas visita previstas na semana, não concluídas
    const visitasPrevistas = tasksV.filter((t) => (t.attendance_type || "tarefa") === "visita" && inPeriod(t.due_date) && !t.completed);
    // Visitas realizadas: tarefas visita concluídas na semana (data efetiva)
    const visitasRealizadas = tasksV.filter((t) => (t.attendance_type || "tarefa") === "visita" && t.completed && inPeriod(t.completed_at || t.due_date));
    // Contatos: diferencia tentativa x conversa efetiva, preservando quem fez
    let contatosTentativa = 0, contatosEfetiva = 0;
    const contatoRecords = [];
    for (const o of oppsV) for (const c of (o.contact_history || [])) {
      if (!inPeriod(c.date || c.recorded_at)) continue;
      const isEff = ["realizado", "outro_contato"].includes(c.result);
      if (isEff) contatosEfetiva++; else contatosTentativa++;
      contatoRecords.push({ o, c, proprio: sameUser(c.user_name, v.label) });
    }
    // Cotações solicitadas: quotation_id + ready_to_quote_at na semana (pedido ao operacional)
    const cotacoesSolicitadas = oppsV.filter((o) => o.quotation_id && inPeriod(o.ready_to_quote_at));
    const cotacoesSemData = oppsV.filter((o) => o.quotation_id && !o.ready_to_quote_at).length;
    // Pendências p/ acompanhamento: tarefas vencidas não concluídas + cotações paradas no operacional
    const pendTasks = tasksV.filter((t) => !t.completed && (t.due_date || "").slice(0, 10) < today);
    const pendCotacoes = oppsV.filter((o) => o.quotation_id && ["em_cotacao", "pronto_para_cotar", "aguardando_dados", "diagnostico_risco"].includes(normalizeStage(o.stage)));
    return {
      leadsNovos, visitasPrevistas, visitasRealizadas,
      contatosTentativa, contatosEfetiva, contatoRecords,
      cotacoesSolicitadas, cotacoesSemData,
      pendencias: [...pendTasks, ...pendCotacoes],
    };
  };

  const openDrill = (metric, v, records, kind) => setDrill({ metric, email: v.email, label: v.label, records, kind });

  const salvar = () => toast({ title: "Revisão registrada", description: "A persistência dos combinados da reunião (entidade dedicada) está pendente de autorização." });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Revisão semanal</p>
          <h2 className="font-heading text-xl font-bold text-foreground">Produção e pendências por vendedor</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Cada número abre os registros que o compõem, no mesmo vendedor e período.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setWeekRef(startOfWeek(new Date(weekRef.getTime() - 7 * 86400000)))} className="h-8 w-8 rounded-md border border-border hover:bg-muted/40">‹</button>
          <span className="text-sm font-medium">{fmt(mon)} a {fmt(sun)}</span>
          <button onClick={() => setWeekRef(startOfWeek(new Date(weekRef.getTime() + 7 * 86400000)))} className="h-8 w-8 rounded-md border border-border hover:bg-muted/40">›</button>
          <button onClick={() => setWeekRef(startOfWeek(new Date()))} className="rounded-full border border-border px-3 py-1 text-xs hover:bg-muted/40">Semana atual</button>
        </div>
      </div>

      <div className="rounded-lg bg-primary/5 border border-primary/20 p-3 flex items-start gap-2">
        <Info className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p className="text-xs text-muted-foreground">Levados em conta: data de cadastro (sem rascunhos), data planejada para previstas, data efetiva para realizadas, tentativa vs. conversa efetiva nos contatos, e pedido único ao operacional pela data de envio. Uma tarefa concluída não prova conversa. Quando falta dado, mostra-se “A conferir”.</p>
      </div>

      {/* Tabela por vendedor */}
      <div className="rounded-xl border border-border bg-card shadow-soft overflow-x-auto">
        <div className="min-w-[920px]">
          <div className="grid grid-cols-[180px_repeat(6,1fr)] border-b border-border bg-muted/30 text-[11px] uppercase tracking-wider text-muted-foreground">
            <div className="px-3 py-2">Vendedor</div>
            <div className="px-2 py-2 text-center">Leads novos</div>
            <div className="px-2 py-2 text-center">Visitas previstas</div>
            <div className="px-2 py-2 text-center">Visitas realizadas</div>
            <div className="px-2 py-2 text-center">Contatos (efet./tent.)</div>
            <div className="px-2 py-2 text-center">Cotações solicitadas</div>
            <div className="px-2 py-2 text-center">Pendências</div>
          </div>
          {rows.map((v) => {
            const m = metricsFor(v);
            return (
              <div key={v.email} className="grid grid-cols-[180px_repeat(6,1fr)] border-b border-border last:border-b-0 items-center">
                <div className="px-3 py-3"><p className="text-sm font-medium text-foreground truncate">{v.label}</p></div>
                <button onClick={() => openDrill("leads", v, m.leadsNovos, "opp")} className="px-2 py-3 text-center hover:bg-muted/40"><p className="text-lg font-heading font-bold text-foreground">{m.leadsNovos.length}</p></button>
                <button onClick={() => openDrill("previstas", v, m.visitasPrevistas, "task")} className="px-2 py-3 text-center hover:bg-muted/40"><p className="text-lg font-heading font-bold text-foreground">{m.visitasPrevistas.length}</p></button>
                <button onClick={() => openDrill("realizadas", v, m.visitasRealizadas, "task")} className="px-2 py-3 text-center hover:bg-muted/40"><p className="text-lg font-heading font-bold text-foreground">{m.visitasRealizadas.length}</p></button>
                <button onClick={() => openDrill("contatos", v, m.contatoRecords, "contato")} className="px-2 py-3 text-center hover:bg-muted/40"><p className="text-sm font-heading font-bold text-foreground">{m.contatosEfetiva}<span className="text-muted-foreground font-normal"> / {m.contatosTentativa}</span></p></button>
                <button onClick={() => openDrill("cotacoes", v, m.cotacoesSolicitadas, "opp")} className="px-2 py-3 text-center hover:bg-muted/40"><p className="text-lg font-heading font-bold text-foreground">{m.cotacoesSolicitadas.length}</p>{m.cotacoesSemData > 0 && <p className="text-[10px] text-muted-foreground">+{m.cotacoesSemData} a conferir</p>}</button>
                <button onClick={() => openDrill("pendencias", v, m.pendencias, "pend")} className="px-2 py-3 text-center hover:bg-muted/40"><p className="text-lg font-heading font-bold text-foreground">{m.pendencias.length}</p></button>
              </div>
            );
          })}
          {rows.length === 0 && <div className="px-3 py-6 text-sm text-muted-foreground">Nenhum vendedor neste filtro.</div>}
        </div>
      </div>

      {/* Drilldown */}
      {drill && (
        <div className="rounded-xl border border-border bg-card p-4 shadow-soft">
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{drill.label} · {fmt(mon)} a {fmt(sun)}</p>
              <h3 className="font-heading font-semibold text-foreground capitalize">{({ leads: "Leads novos", previstas: "Visitas previstas", realizadas: "Visitas realizadas", contatos: "Contatos registrados", cotacoes: "Cotações solicitadas", pendencias: "Pendências p/ acompanhamento" })[drill.metric]}</h3>
            </div>
            <button onClick={() => setDrill(null)} className="text-muted-foreground hover:text-foreground text-xl leading-none">×</button>
          </div>
          {drill.records.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem registros neste critério para o período.</p>
          ) : (
            <ul className="space-y-1.5 max-h-64 overflow-y-auto">
              {drill.records.map((r, i) => {
                if (drill.kind === "opp" || drill.kind === "pend" && r.client_name && !r.title) {
                  return <li key={i}><Link to={`/crm?opportunity=${r.id}`} className="block rounded-md border border-border/60 px-3 py-2 text-sm hover:border-primary/40 hover:bg-primary/5"><span className="font-medium">{r.client_name}</span><span className="text-muted-foreground"> · {stageLabel(r.stage)} · cadastro {(r.created_date || "").slice(0, 10).split("-").reverse().join("/")}</span>{drill.metric === "cotacoes" && r.ready_to_quote_at && <span className="text-muted-foreground"> · enviado {(r.ready_to_quote_at || "").slice(0, 10).split("-").reverse().join("/")}</span>}</Link></li>;
                }
                if (drill.kind === "task") {
                  return <li key={i}><span className="block rounded-md border border-border/60 px-3 py-2 text-sm"><span className="font-medium">{r.client_name || r.title}</span><span className="text-muted-foreground"> · {(r.attendance_type || "tarefa")} · {(r.due_date || "").slice(0, 10).split("-").reverse().join("/")}{r.completed ? " · concluída" : ""}</span></span></li>;
                }
                if (drill.kind === "contato") {
                  return <li key={i}><Link to={`/crm?opportunity=${r.o.id}`} className="block rounded-md border border-border/60 px-3 py-2 text-sm hover:bg-muted/40"><span className="font-medium">{r.o.client_name}</span><span className="text-muted-foreground"> · {r.c.result} · {(r.c.date || r.c.recorded_at || "").slice(0, 10).split("-").reverse().join("/")}{r.c.user_name ? ` · por ${r.c.user_name}` : ""}{!r.proprio ? " (registrado por outro vendedor)" : ""}</span></Link></li>;
                }
                // pendência genérica
                return <li key={i}><Link to={`/crm?opportunity=${r.id}`} className="block rounded-md border border-border/60 px-3 py-2 text-sm hover:bg-muted/40"><span className="font-medium">{r.client_name || r.title}</span></Link></li>;
              })}
            </ul>
          )}
        </div>
      )}

      {/* Registro dos combinados */}
      <div className="rounded-xl border border-border bg-card p-5 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Combinados da reunião</p>
            <h3 className="font-heading font-semibold text-foreground">Vinculado à semana e ao vendedor/equipe selecionada</h3>
          </div>
          <span className="text-xs rounded-full bg-muted px-2 py-1">{seller ? (rows[0]?.label || "Vendedor") : "Equipe"} · {fmt(mon)}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { k: "avancou", l: "O que avançou nesta semana?" },
            { k: "dificuldades", l: "Quais dificuldades apareceram?" },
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
          <p className="text-xs text-muted-foreground">A persistência dedicada está pendente; o registro fica nesta tela por enquanto.</p>
          <Button onClick={salvar} size="sm">Salvar revisão</Button>
        </div>
      </div>
    </div>
  );
}