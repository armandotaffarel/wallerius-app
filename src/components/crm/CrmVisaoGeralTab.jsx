import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Eye, Phone, FileText, Check, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import CrmKpiCard from "./CrmKpiCard";
import RegistrarContatoDialog from "./RegistrarContatoDialog";
import {
  normalizeStage, stageLabel, stageColor,
  CRM_STAGES_NEW, missingFieldsForReadyToQuote, fieldLabel,
} from "@/lib/crmStageMap";
import { toUtcDate } from "@/lib/dateFormat";

const safeNum = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const todayStr = new Date().toDateString();
const daysSince = (d) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : null);
// Formata no fuso de Brasília (America/Sao_Paulo). toUtcDate corrige strings
// ISO sem "Z" vindas da plataforma (interpretadas como UTC) antes da conversão.
const fmtDateTime = (d) =>
  d
    ? toUtcDate(d).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
    : "—";

const OPEN_STAGES = new Set([
  "lead_identificado", "contato_efetivo", "diagnostico_risco", "aguardando_dados",
  "pronto_para_cotar", "em_cotacao", "proposta_apresentada", "negociacao",
]);

// Aba "Visão Geral" do CRM no padrão dos mockups:
//  • Master: 6 KPIs + filtro + tabela "Tudo que está acontecendo" + "Central de acompanhamento"
//  • Vendedor (ou master em modo visão): banner amarelo + 5 KPIs + avisos da gestão + 3 colunas
export default function CrmVisaoGeralTab({
  opps, tasks, userMap, isMaster, viewAsVendedor, vendedorLabel,
  vendedorOptions, onClearVendedor, onSetVendedor, search, setSearch, onEditOpp,
  user, onReload,
}) {
  const navigate = useNavigate();
  const [alerts, setAlerts] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [etapaFilter, setEtapaFilter] = useState("all");
  const [contatoOpp, setContatoOpp] = useState(null);

  useEffect(() => {
    base44.entities.SalesAlert.list("-raised_at", 200).then(setAlerts).catch(() => {});
  }, []);

  const isVendedorView = !!viewAsVendedor;

  const alertsForView = useMemo(
    () => (viewAsVendedor ? alerts.filter((a) => a.vendedor_email === viewAsVendedor) : alerts),
    [alerts, viewAsVendedor],
  );

  const openOpps = useMemo(
    () => opps.filter((o) => OPEN_STAGES.has(normalizeStage(o.stage))),
    [opps],
  );
  const pipelineValue = openOpps.reduce((s, o) => s + safeNum(o.estimated_premium), 0);

  const tasksToday = useMemo(
    () => tasks.filter((t) => t.due_date && new Date(t.due_date).toDateString() === todayStr),
    [tasks],
  );
  const tasksTodayPending = tasksToday.filter((t) => !t.completed);

  const semMovimento = useMemo(
    () => openOpps.filter((o) => {
      const d = daysSince(o.updated_date || o.created_date);
      return d !== null && d > 7;
    }),
    [openOpps],
  );
  const aguardandoCliente = openOpps.filter((o) => normalizeStage(o.stage) === "aguardando_dados");
  const prontasCotar = openOpps.filter((o) => normalizeStage(o.stage) === "pronto_para_cotar");
  const avisosSemResposta = alertsForView.filter(
    (a) => a.status === "aberto" && a.requires_response && !a.response,
  );

  const tableRows = useMemo(() => {
    let rows = openOpps;
    if (etapaFilter !== "all") rows = rows.filter((o) => normalizeStage(o.stage) === etapaFilter);
    return rows
      .map((o) => ({
        ...o,
        _overdue:
          o.next_followup && new Date(o.next_followup) < new Date(new Date().toDateString())
            ? daysSince(o.next_followup)
            : null,
      }))
      .sort((a, b) => {
        if ((a._overdue ?? 999) !== (b._overdue ?? 999)) return (a._overdue ?? 999) - (b._overdue ?? 999);
        return new Date(b.updated_date || 0) - new Date(a.updated_date || 0);
      })
      .slice(0, 20);
  }, [openOpps, etapaFilter]);

  const selected = useMemo(
    () => (selectedId ? opps.find((o) => o.id === selectedId) || tableRows[0] : tableRows[0]),
    [selectedId, opps, tableRows],
  );

  const alertByClient = useMemo(() => {
    const map = {};
    for (const a of alertsForView) {
      if (a.status === "aberto" && a.context_label && (!map[a.context_label] || a.requires_response)) {
        map[a.context_label] = a;
      }
    }
    return map;
  }, [alertsForView]);

  const selectedHistory = useMemo(() => {
    if (!selected) return [];
    const items = [];
    for (const t of tasks) {
      if (t.opportunity_id === selected.id) {
        items.push({ date: t.updated_date || t.created_date, text: `${t.completed ? "✓" : "○"} ${t.title}`, who: t.assignee_name });
      }
    }
    if (selected.created_date) items.push({ date: selected.created_date, text: "Oportunidade criada", who: selected.salesperson_name });
    if (selected.last_contact) items.push({ date: selected.last_contact, text: "Último contato registrado", who: selected.salesperson_name });
    return items.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0)).slice(0, 8);
  }, [selected, tasks]);

  // ===== VENDEDOR VIEW =====
  if (isVendedorView) {
    const myTasksToday = tasks.filter(
      (t) => t.assignee_email === viewAsVendedor && t.due_date && new Date(t.due_date).toDateString() === todayStr,
    );
    const myDone = myTasksToday.filter((t) => t.completed).length;
    const myOverdue = tasks.filter(
      (t) => t.assignee_email === viewAsVendedor && !t.completed && t.due_date && new Date(t.due_date) < new Date(new Date().toDateString()),
    );
    const oldestOverdue = myOverdue.length ? Math.min(...myOverdue.map((t) => daysSince(t.due_date) || 0)) : 0;
    const myOpps = opps;
    const myAguardando = myOpps.filter((o) => normalizeStage(o.stage) === "aguardando_dados");
    const myProntas = myOpps.filter((o) => normalizeStage(o.stage) === "pronto_para_cotar");
    const myAlertsOpen = alertsForView.filter((a) => a.status === "aberto");
    const myAlertsResp = myAlertsOpen.filter((a) => a.requires_response && !a.response);

    const respond = async (a, resp) => {
      try {
        const now = new Date().toISOString();
        if (a.id) {
          await base44.entities.SalesAlert.update(a.id, {
            response: resp, responded_at: now, status: "resolvido", resolved_at: now,
          });
        }
        setAlerts((prev) => prev.map((x) => (x.id === a.id ? { ...x, response: resp, status: "resolvido" } : x)));
      } catch (e) { /* silencioso */ }
    };

    return (
      <div className="space-y-4">
        {isMaster && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold text-amber-900 uppercase tracking-wider">Modo de visualização</p>
              <p className="text-sm text-amber-900 font-medium">Você está vendo o CRM como {vendedorLabel}</p>
            </div>
            <Button variant="outline" size="sm" onClick={onClearVendedor} className="bg-white border-amber-300 text-amber-900 hover:bg-amber-100">
              Sair deste modo
            </Button>
          </div>
        )}

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <CrmKpiCard label="Minha agenda de hoje" value={String(myTasksToday.length)} sub={`${myDone} concluídos · ${myTasksToday.length - myDone} pendentes`} tone="blue" />
          <CrmKpiCard label="Avisos da gestão" value={String(myAlertsOpen.length)} sub={`${myAlertsResp.length} precisa de resposta`} tone="red" />
          <CrmKpiCard label="Retornos atrasados" value={String(myOverdue.length)} sub={myOverdue.length ? `mais antigo: ${oldestOverdue} dias` : "em dia"} tone="red" />
          <CrmKpiCard label="Aguardando cliente" value={String(myAguardando.length)} sub="documentos ou retorno" tone="orange" />
          <CrmKpiCard label="Prontas para cotar" value={String(myProntas.length)} sub="dados mínimos completos" tone="purple" />
        </div>

        {myAlertsResp.length > 0 && (
          <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
            <h3 className="text-sm font-heading font-semibold mb-3">Avisos e perguntas da gestão</h3>
            <div className="space-y-3">
              {myAlertsResp.slice(0, 4).map((a) => (
                <div key={a.id || a.dedup_key} className="border border-border rounded-lg p-3">
                  <p className="text-[11px] text-muted-foreground">
                    {a.created_by_name || a.vendedor_name || "Gestão"} · {fmtDateTime(a.raised_at || a.created_date)}
                  </p>
                  <p className="text-sm font-medium mt-0.5">{a.is_manual ? a.message : a.rule_label}</p>
                  {a.context_label && <p className="text-[11px] text-muted-foreground mt-0.5">Vinculado à oportunidade: {a.context_label}</p>}
                  <div className="flex items-center gap-2 mt-2">
                    <Button size="sm" onClick={() => respond(a, "sim")} className="h-7 bg-secondary text-secondary-foreground hover:bg-secondary/80 text-xs">
                      <Check className="h-3.5 w-3.5 mr-1" /> Sim
                    </Button>
                    <Button size="sm" onClick={() => respond(a, "nao")} className="h-7 bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs">
                      <X className="h-3.5 w-3.5 mr-1" /> Não
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
            <h3 className="text-sm font-heading font-semibold mb-3">Minha agenda</h3>
            <div className="space-y-2">
              {myTasksToday.slice(0, 8).map((t) => {
                const overdue = !t.completed && t.due_date && new Date(t.due_date) < new Date(new Date().toDateString());
                return (
                  <div key={t.id} className="flex items-start gap-2 py-1.5 border-b border-border/40 last:border-0">
                    <span className={`mt-1 h-2 w-2 rounded-full shrink-0 ${overdue ? "bg-destructive" : t.completed ? "bg-secondary" : "bg-primary"}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">{t.client_name || t.title}</p>
                      <p className="text-[11px] text-muted-foreground truncate">{t.title}</p>
                    </div>
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {t.due_date ? new Date(t.due_date).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : ""}
                    </span>
                  </div>
                );
              })}
              {myTasksToday.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">Nada agendado para hoje.</p>}
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
            <h3 className="text-sm font-heading font-semibold mb-3">Minhas oportunidades</h3>
            <div className="space-y-2">
              {myOpps.filter((o) => OPEN_STAGES.has(normalizeStage(o.stage))).slice(0, 8).map((o) => {
                const stageIdx = CRM_STAGES_NEW.findIndex((s) => s.id === normalizeStage(o.stage));
                const progress = Math.round(((stageIdx + 1) / CRM_STAGES_NEW.length) * 100);
                return (
                  <button
                    key={o.id}
                    onClick={() => setSelectedId(o.id)}
                    className={`w-full text-left p-2 rounded-lg border ${selected?.id === o.id ? "border-primary bg-primary/5" : "border-border hover:bg-muted/30"}`}
                  >
                    <p className="text-sm font-medium truncate">{o.client_name}</p>
                    <p className="text-[11px] text-muted-foreground">{stageLabel(o.stage)}</p>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden mt-1.5">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${progress}%` }} />
                    </div>
                  </button>
                );
              })}
              {myOpps.length === 0 && <p className="text-xs text-muted-foreground text-center py-4">Sem oportunidades.</p>}
            </div>
          </div>

          <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
            {selected ? (
              <>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-heading font-semibold truncate">{selected.client_name}</h3>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {selected.ramo || selected.product} · {selected.city || selected.state || ""}
                </p>
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: stageColor(selected.stage) }}>
                    {stageLabel(selected.stage)}
                  </span>
                  {alertByClient[selected.client_name] && (
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-destructive/15 text-destructive">Aviso da gestão</span>
                  )}
                </div>
                {(() => {
                  const missing = missingFieldsForReadyToQuote(selected);
                  return (
                    <div className="mt-3">
                      <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-1.5">O que falta para avançar</p>
                      {missing.length === 0 ? (
                        <p className="text-xs text-secondary">Dados mínimos completos ✓</p>
                      ) : (
                        <ul className="space-y-1">
                          {missing.map((f) => (
                            <li key={f} className="text-xs text-muted-foreground flex items-center gap-1.5">
                              <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" /> {fieldLabel(f)}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })()}
                <div className="flex items-center gap-2 mt-3">
                  <Button size="sm" onClick={() => setContatoOpp(selected)} className="h-8 text-xs">
                    <Phone className="h-3.5 w-3.5 mr-1.5" /> Registrar contato
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => onEditOpp(selected)} className="h-8 text-xs">
                    <FileText className="h-3.5 w-3.5 mr-1.5" /> Editar
                  </Button>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground text-center py-8">Selecione uma oportunidade.</p>
            )}
          </div>
        </div>
        <RegistrarContatoDialog
          open={!!contatoOpp}
          onOpenChange={(v) => !v && setContatoOpp(null)}
          opp={contatoOpp}
          user={user}
          onReload={onReload}
        />
      </div>
    );
  }

  // ===== MASTER VIEW =====
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <CrmKpiCard label="Oportunidades ativas" value={String(openOpps.length)} sub={`R$ ${pipelineValue.toLocaleString("pt-BR", { minimumFractionDigits: 0 })} em prêmio potencial`} tone="blue" />
        <CrmKpiCard label="Contatos para hoje" value={String(tasksToday.length)} sub={`${tasksTodayPending.length} ainda pendentes`} tone="blue" />
        <CrmKpiCard label="Sem movimento" value={String(semMovimento.length)} sub="há mais de 7 dias" tone="orange" />
        <CrmKpiCard label="Aguardando cliente" value={String(aguardandoCliente.length)} sub="dados ou documentos" tone="orange" />
        <CrmKpiCard label="Prontas para cotar" value={String(prontasCotar.length)} sub="dados mínimos completos" tone="purple" />
        <CrmKpiCard label="Avisos sem resposta" value={String(avisosSemResposta.length)} sub="cobranças da gestão" tone="red" />
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Cliente ou oportunidade" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 bg-card" />
        </div>
        <Select value={etapaFilter} onValueChange={setEtapaFilter}>
          <SelectTrigger className="w-44 bg-card"><SelectValue placeholder="Todas as etapas" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as etapas</SelectItem>
            {CRM_STAGES_NEW.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1 ml-auto">
          <span className="h-1.5 w-1.5 rounded-full bg-secondary animate-pulse" /> Atualização em tempo real
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-soft overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <div>
              <h3 className="text-sm font-heading font-semibold">Tudo que está acontecendo</h3>
              <p className="text-[11px] text-muted-foreground">ordenado por urgência e impacto</p>
            </div>
          </div>
          <div className="overflow-x-auto max-h-[520px] overflow-y-auto kanban-scrollbar">
            <table className="w-full">
              <thead className="sticky top-0 bg-muted/40">
                <tr>
                  {["Cliente / Oportunidade", "Vendedor", "Etapa", "Última movimentação", "Próxima ação", "Gestão"].map((h) => (
                    <th key={h} className="text-left text-[10px] font-medium text-muted-foreground uppercase tracking-wider px-4 py-2.5">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((o) => {
                  const al = alertByClient[o.client_name];
                  return (
                    <tr
                      key={o.id}
                      onClick={() => setSelectedId(o.id)}
                      className={`border-b border-border/40 cursor-pointer hover:bg-muted/30 ${selected?.id === o.id ? "bg-primary/5" : ""}`}
                    >
                      <td className="px-4 py-2.5 text-sm font-medium">{o.client_name}</td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-6 w-6 rounded-full bg-primary/15 text-primary text-[10px] font-bold flex items-center justify-center">
                            {(userMap[o.salesperson_email] || o.salesperson_name || "?").slice(0, 2).toUpperCase()}
                          </span>
                          <span className="text-xs">{userMap[o.salesperson_email] || o.salesperson_name || "—"}</span>
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-muted" style={{ color: stageColor(o.stage) }}>
                          {stageLabel(o.stage)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">
                        {o.last_contact ? fmtDateTime(o.last_contact) : o.updated_date ? fmtDateTime(o.updated_date) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {o.next_action || (o.next_followup ? `Retorno ${new Date(o.next_followup).toLocaleDateString("pt-BR")}` : "—")}
                        {o._overdue !== null && <span className="text-destructive font-medium ml-1">Atrasado {o._overdue}d</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        {al ? (
                          <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${al.requires_response ? "bg-destructive/15 text-destructive" : "bg-chart-3/15 text-chart-3"}`}>
                            {al.requires_response ? "Aviso pendente" : "Aviso"}
                          </span>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">Sem aviso</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {tableRows.length === 0 && (
                  <tr><td colSpan={6} className="py-8 text-center text-sm text-muted-foreground">Nenhuma oportunidade ativa.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 shadow-soft">
          {selected ? (
            <>
              <h3 className="text-base font-heading font-semibold">{selected.client_name}</h3>
              <p className="text-[11px] text-muted-foreground">
                {selected.ramo || selected.product} · Responsável: {userMap[selected.salesperson_email] || selected.salesperson_name || "—"}
              </p>
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                <span className="text-[10px] font-medium px-2 py-0.5 rounded-full text-white" style={{ backgroundColor: stageColor(selected.stage) }}>
                  {stageLabel(selected.stage)}
                </span>
                {selected._overdue != null && (
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-destructive/15 text-destructive">
                    Atrasado {selected._overdue}d
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-3">
                {selected.salesperson_email && (
                  <Button size="sm" onClick={() => onSetVendedor(selected.salesperson_email)} className="h-8 text-xs">
                    <Eye className="h-3.5 w-3.5 mr-1.5" /> Ver a tela do vendedor
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => onEditOpp(selected)} className="h-8 text-xs">Editar</Button>
              </div>
              <div className="mt-4">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2">Últimos acontecimentos</p>
                <div className="space-y-2.5">
                  {selectedHistory.map((h, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs">{h.text}</p>
                        <p className="text-[10px] text-muted-foreground">{h.date ? fmtDateTime(h.date) : "—"}{h.who ? ` · ${h.who}` : ""}</p>
                      </div>
                    </div>
                  ))}
                  {selectedHistory.length === 0 && <p className="text-xs text-muted-foreground">Sem registros.</p>}
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-8">Selecione uma oportunidade.</p>
          )}
        </div>
      </div>
    </div>
  );
}