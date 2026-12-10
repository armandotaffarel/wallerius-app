import { useEffect, useState, useMemo } from "react";
import { useNavigate, useParams, useOutletContext, Link } from "react-router-dom";
import {
  ArrowLeft, Plus, Pencil, Trash2, Save, Loader2, Clock,
  CheckCircle2, AlertCircle, FileText, ListChecks, ExternalLink, Lock
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem
} from "@/components/ui/select";
import {
  Tabs, TabsList, TabsTrigger, TabsContent
} from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import PageHeader from "@/components/shared/PageHeader";
import MarketFormDialog from "@/components/renovation/MarketFormDialog";
import QarItemFormDialog from "@/components/renovation/QarItemFormDialog";
import CloseRenovationDialog from "@/components/renovation/CloseRenovationDialog";
import {
  ETAPAS, ETAPA_LABEL, BLOQUEIOS, BLOQUEIO_LABEL, PRIORIDADES, PRIORIDADE_LABEL,
  STATUS_GERAL, MERCADO_STATUS, MERCADO_STATUS_LABEL, QAR_TYPES, QAR_TYPE_LABEL,
  QAR_STATUS_LABEL, daysRemaining, fmtDate, fmtDateTime, fmtBRL
} from "@/lib/renovationConstants";

export default function RenovationDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useOutletContext() || {};
  const { toast } = useToast();
  const [renovation, setRenovation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [insurers, setInsurers] = useState([]);
  const [tab, setTab] = useState("geral");
  const [closeOpen, setCloseOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [r, us, ins] = await Promise.all([
        base44.entities.Renovation.get(id),
        base44.entities.User.list("-created_date", 200).catch(() => []),
        base44.entities.Insurer.filter({ active: true }).catch(() => []),
      ]);
      setRenovation(r);
      setUsers(us || []);
      setInsurers(ins || []);
    } catch (e) {
      toast({ title: "Erro ao carregar processo", description: e.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  if (user && user.role !== "master") {
    return (
      <div className="space-y-5">
        <PageHeader title="Renovações Empresariais" subtitle="Acesso restrito" />
        <div className="flex flex-col items-center justify-center h-72 gap-3 text-center">
          <div className="h-14 w-14 rounded-2xl bg-muted flex items-center justify-center">
            <Lock className="h-7 w-7 text-muted-foreground" />
          </div>
          <p className="text-sm font-semibold">Acesso restrito</p>
          <p className="text-xs text-muted-foreground max-w-md">Apenas gestores Master podem acessar as Renovações Empresariais.</p>
          <Button variant="outline" size="sm" onClick={() => navigate("/renovacoes-empresariais")}>Voltar à lista</Button>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }
  if (!renovation) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <AlertCircle className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Processo não encontrado.</p>
        <Button variant="outline" size="sm" onClick={() => navigate("/renovacoes-empresariais")}>Voltar à lista</Button>
      </div>
    );
  }

  const days = daysRemaining(renovation.due_date);
  const setR = (patch) => setRenovation((r) => ({ ...r, ...patch }));

  const invoke = async (payload) => {
    const res = await base44.functions.invoke("renovationAction", { renovation_id: id, ...payload });
    if (res.data?.error) throw new Error(res.data.error);
    if (res.data?.timeline) setR({ timeline: res.data.timeline });
    return res.data;
  };

  const handleClose = async (data) => {
    const res = await invoke({ action: "close_renovation", ...data });
    toast({
      title: "Renovação fechada",
      description: `Novo processo ${res.next_process_number} criado com prazo em ${fmtDate(res.next_prazo)} (D-120).`,
    });
    setCloseOpen(false);
    load();
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Renovação ${renovation.process_number}`}
        subtitle={renovation.client_name || "—"}
      >
        <div className="flex items-center gap-2">
          {renovation.status_geral !== "renovado" && (
            <Button size="sm" onClick={() => setCloseOpen(true)}>
              <CheckCircle2 className="h-3.5 w-3.5" /> Fechar renovação
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => navigate("/renovacoes-empresariais")}>
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar
          </Button>
        </div>
      </PageHeader>

      {/* Cabeçalho operacional */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <HeaderStat label="Vencimento" value={fmtDate(renovation.due_date)} hint={days === null ? "" : `${days} dias restantes`} tone={days < 0 ? "destructive" : days <= 30 ? "chart3" : "default"} />
        <HeaderStat label="Etapa atual" value={ETAPA_LABEL[renovation.etapa] || renovation.etapa} />
        <HeaderStat label="Bloqueio" value={BLOQUEIO_LABEL[renovation.bloqueio] || "—"} tone={renovation.bloqueio && renovation.bloqueio !== "sem_bloqueio" ? "chart4" : "default"} />
        <HeaderStat label="Status geral" value={STATUS_GERAL.find((s) => s.key === renovation.status_geral)?.label || renovation.status_geral} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="geral">Visão geral</TabsTrigger>
          <TabsTrigger value="mercado">Mercado segurador</TabsTrigger>
          <TabsTrigger value="qar">QAR e documentos</TabsTrigger>
          <TabsTrigger value="tarefas">Tarefas e agenda</TabsTrigger>
          <TabsTrigger value="comparativo">Comparativo</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
        </TabsList>

        <TabsContent value="geral"><GeneralTab renovation={renovation} users={users} setR={setR} onSave={invoke} toast={toast} currentUser={user} /></TabsContent>
        <TabsContent value="mercado"><MarketTab renovation={renovation} users={users} insurers={insurers} onSave={invoke} toast={toast} /></TabsContent>
        <TabsContent value="qar"><QarTab renovation={renovation} users={users} onSave={invoke} toast={toast} currentUser={user} /></TabsContent>
        <TabsContent value="tarefas"><TasksTab renovation={renovation} /></TabsContent>
        <TabsContent value="comparativo"><ComparativoTab renovation={renovation} onSave={invoke} toast={toast} /></TabsContent>
        <TabsContent value="timeline"><TimelineTab renovation={renovation} /></TabsContent>
      </Tabs>

      <CloseRenovationDialog
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        onConfirm={handleClose}
        renovation={renovation}
        insurers={insurers}
      />
    </div>
  );
}

function HeaderStat({ label, value, hint, tone = "default" }) {
  const color = tone === "destructive" ? "text-destructive" : tone === "chart3" ? "text-chart-3" : tone === "chart4" ? "text-chart-4" : "text-foreground";
  return (
    <div className="bg-card border border-border rounded-xl p-3 shadow-soft">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`text-sm font-semibold mt-1 ${color}`}>{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function GeneralTab({ renovation, users, setR, onSave, toast, currentUser }) {
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...renovation });

  useEffect(() => setForm({ ...renovation }), [renovation.id]);
  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const onUser = (email) => {
    const u = users.find((x) => x.email === email);
    setF("responsible_email", email);
    setF("responsible_name", u?.nickname || u?.display_name || u?.full_name || email);
  };

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ action: "update_core", ...form });
      toast({ title: "Dados salvos" });
    } catch (e) {
      toast({ title: "Erro ao salvar", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Cliente"><Input value={form.client_name || ""} onChange={(e) => setF("client_name", e.target.value)} /></Field>
          <Field label="Apólice vigente (nº)"><Input value={form.policy_number || ""} onChange={(e) => setF("policy_number", e.target.value)} /></Field>
          <Field label="Seguradora atual"><Input value={form.insurer || ""} onChange={(e) => setF("insurer", e.target.value)} /></Field>
          <Field label="Ramo"><Input value={form.insurance_line || ""} onChange={(e) => setF("insurance_line", e.target.value)} /></Field>
          <Field label="Tipo de risco"><Input value={form.risk_type || ""} onChange={(e) => setF("risk_type", e.target.value)} /></Field>
          <Field label="Prêmio atual (R$)"><Input type="number" value={form.premium_current ?? 0} onChange={(e) => setF("premium_current", Number(e.target.value) || 0)} /></Field>
          <Field label="Comissão atual (R$)"><Input type="number" value={form.commission_current ?? 0} onChange={(e) => setF("commission_current", Number(e.target.value) || 0)} /></Field>
          <Field label="Início da vigência"><Input type="date" value={form.coverage_start || ""} onChange={(e) => setF("coverage_start", e.target.value)} /></Field>
          <Field label="Fim da vigência"><Input type="date" value={form.coverage_end || ""} onChange={(e) => setF("coverage_end", e.target.value)} /></Field>
          <Field label="Vencimento da apólice"><Input type="date" value={form.due_date || ""} onChange={(e) => setF("due_date", e.target.value)} /></Field>
          <Field label="Prazo de resolução (cliente)"><Input type="date" value={form.prazo_resolucao || ""} onChange={(e) => setF("prazo_resolucao", e.target.value)} /></Field>
          <Field label="Etapa">
            <Select value={form.etapa} onValueChange={(v) => setF("etapa", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ETAPAS.map((e) => <SelectItem key={e.key} value={e.key}>{e.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Bloqueio">
            <Select value={form.bloqueio} onValueChange={(v) => setF("bloqueio", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{BLOQUEIOS.map((b) => <SelectItem key={b.key} value={b.key}>{b.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Status geral">
            <Select value={form.status_geral} onValueChange={(v) => setF("status_geral", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{STATUS_GERAL.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Prioridade">
            <Select value={form.priority} onValueChange={(v) => setF("priority", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PRIORIDADES.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Responsável">
            <Select value={form.responsible_email} onValueChange={onUser}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">{users.map((u) => <SelectItem key={u.email} value={u.email}>{u.nickname || u.display_name || u.full_name || u.email}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
          <Field label="Próxima ação"><Input value={form.next_action || ""} onChange={(e) => setF("next_action", e.target.value)} /></Field>
          <Field label="Data da próxima ação"><Input type="date" value={form.next_action_date || ""} onChange={(e) => setF("next_action_date", e.target.value)} /></Field>
          <div className="sm:col-span-2">
            <Field label="Observações"><Textarea rows={3} value={form.notes || ""} onChange={(e) => setF("notes", e.target.value)} /></Field>
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Save className="h-4 w-4 mr-1" />} Salvar alterações
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function MarketTab({ renovation, users: _users, insurers, onSave, toast }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const add = () => { setEditing(null); setOpen(true); };
  const edit = (e) => { setEditing(e); setOpen(true); };
  const remove = async (entryId) => {
    if (!confirm("Remover esta seguradora do mercado segurador?")) return;
    try {
      await onSave({ action: "remove_mercado", entry_id: entryId });
      toast({ title: "Entrada removida" });
      // refresh via parent reload
      const fresh = await base44.entities.Renovation.get(renovation.id);
      if (fresh) window.location.reload();
    } catch (e) { toast({ title: "Erro", description: e.message, variant: "destructive" }); }
  };
  const submit = async (entry) => {
    setOpen(false);
    try {
      if (editing) await onSave({ action: "update_mercado", entry: { ...entry, id: editing.id } });
      else await onSave({ action: "add_mercado", entry });
      window.location.reload();
    } catch (e) { toast({ title: "Erro", description: e.message, variant: "destructive" }); }
  };

  const list = renovation.mercado_segurador || [];
  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">{list.length} seguradora(s) consultada(s)</p>
        <Button size="sm" onClick={add}><Plus className="h-4 w-4" /> Adicionar seguradora</Button>
      </div>
      {list.length === 0 ? (
        <Empty label="Nenhuma seguradora consultada ainda." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {list.map((m) => (
            <div key={m.id} className="bg-card border border-border rounded-xl p-4 shadow-soft space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-sm">{m.insurer_name}</p>
                  <p className="text-[11px] text-muted-foreground">{m.contact || "—"} {m.email ? `· ${m.email}` : ""}</p>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${m.status === "proposta_recebida" ? "bg-secondary/10 text-secondary border-secondary/20" : m.status === "negativa" ? "bg-destructive/10 text-destructive border-destructive/20" : "bg-muted text-muted-foreground border-border"}`}>
                  {MERCADO_STATUS_LABEL[m.status] || m.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                <Info label="Reserva" value={fmtDate(m.market_reservation_date)} />
                <Info label="Cotação enviada" value={fmtDate(m.quotation_sent_date)} />
                <Info label="Último retorno" value={fmtDate(m.last_return_date)} />
                <Info label="Último follow-up" value={fmtDate(m.last_followup_date)} />
                <Info label="Nº proposta" value={m.proposal_number || "—"} />
                <Info label="Validade" value={m.validity || "—"} />
                <Info label="Prêmio" value={fmtBRL(m.premium)} />
                <Info label="Comissão" value={fmtBRL(m.commission)} />
              </div>
              {m.deductibles && <p className="text-[11px] text-muted-foreground">Franquias: {m.deductibles}</p>}
              {m.current_pendency && <p className="text-[11px] text-chart-4">Pendência: {m.current_pendency}{m.pendency_responsible ? ` · ${m.pendency_responsible}` : ""}{m.deadline ? ` · até ${fmtDate(m.deadline)}` : ""}</p>}
              {m.additional_info_requested && <p className="text-[11px] text-muted-foreground">Info. adicional solicitada: {m.additional_info_requested}</p>}
              {m.status === "negativa" && m.negation_reason && <p className="text-[11px] text-destructive">Motivo da recusa: {m.negation_reason}</p>}
              {m.notes && <p className="text-[11px] text-muted-foreground">Obs.: {m.notes}</p>}
              {(m.files || []).length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {(m.files || []).map((f, i) => (
                    <a key={i} href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline">
                      <FileText className="h-3 w-3" /> {f.name}
                    </a>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-1 pt-1">
                <Button size="sm" variant="ghost" onClick={() => edit(m)}><Pencil className="h-3.5 w-3.5" /></Button>
                <Button size="sm" variant="ghost" onClick={() => remove(m.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <MarketFormDialog open={open} onClose={() => setOpen(false)} onSave={submit} initial={editing} insurers={insurers} />
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <span className="text-muted-foreground">{label}: </span>
      <span className="text-foreground">{value}</span>
    </div>
  );
}

function QarTab({ renovation, users, onSave, toast, currentUser }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const list = renovation.qar_items || [];
  const add = () => { setEditing(null); setOpen(true); };
  const edit = (q) => { setEditing(q); setOpen(true); };
  const remove = async (itemId) => {
    if (!confirm("Remover este item do checklist?")) return;
    try { await onSave({ action: "remove_qar", item_id: itemId }); window.location.reload(); }
    catch (e) { toast({ title: "Erro", description: e.message, variant: "destructive" }); }
  };
  const submit = async (item) => {
    setOpen(false);
    try {
      if (editing) await onSave({ action: "update_qar", item: { ...item, id: editing.id } });
      else await onSave({ action: "add_qar", item });
      window.location.reload();
    } catch (e) { toast({ title: "Erro", description: e.message, variant: "destructive" }); }
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">Checklist de QAR e documentos · {list.length} iten(s)</p>
        <Button size="sm" onClick={add}><Plus className="h-4 w-4" /> Adicionar item</Button>
      </div>
      {list.length === 0 ? <Empty label="Nenhum item no checklist." /> : (
        <div className="bg-card border border-border rounded-xl divide-y divide-border">
          {list.map((q) => (
            <div key={q.id} className="p-3 flex items-start gap-3">
              {q.status === "concluido" ? <CheckCircle2 className="h-4 w-4 text-secondary mt-0.5" /> : <AlertCircle className="h-4 w-4 text-muted-foreground mt-0.5" />}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium">{QAR_TYPE_LABEL[q.type] || q.type}</span>
                  {q.label && <span className="text-xs text-muted-foreground">· {q.label}</span>}
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                    q.status === "concluido" ? "bg-secondary/10 text-secondary" :
                    q.status === "na" ? "bg-muted text-muted-foreground" :
                    q.status === "desatualizado" ? "bg-chart-4/10 text-chart-4" : "bg-chart-3/10 text-chart-3"}`}>
                    {QAR_STATUS_LABEL[q.status] || q.status}
                  </span>
                  <span className="text-[10px] text-muted-foreground">v{q.version || 1}</span>
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  Atualizado {fmtDate(q.last_update)} · {q.responsible_name || q.responsible_email || "—"}
                  {q.validity ? ` · válido até ${fmtDate(q.validity)}` : ""}
                </div>
                {q.notes && <p className="text-[11px] text-muted-foreground mt-1">{q.notes}</p>}
                <div className="flex items-center gap-3 mt-1">
                  {q.file_url && <a href={q.file_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline"><FileText className="h-3 w-3" /> {q.file_name || "arquivo"}</a>}
                  {(q.history || []).length > 0 && (
                    <span className="text-[10px] text-muted-foreground">histórico: {(q.history || []).length} versão(ões)</span>
                  )}
                </div>
              </div>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => edit(q)}><Pencil className="h-3.5 w-3.5" /></Button>
                <Button size="sm" variant="ghost" onClick={() => remove(q.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <QarItemFormDialog open={open} onClose={() => setOpen(false)} onSave={submit} initial={editing} users={users} currentUser={currentUser} />
    </div>
  );
}

function TasksTab({ renovation }) {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const r = await base44.entities.Task.filter({ assignee_email: renovation.responsible_email }, "-created_date", 20);
        setTasks(r || []);
      } catch { setTasks([]); }
      setLoading(false);
    })();
  }, [renovation.responsible_email]);

  return (
    <div className="space-y-3">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">
          Tarefas atribuídas a {renovation.responsible_name || renovation.responsible_email || "—"} (reaproveita a Gestão de Tarefas).
        </p>
        <Link to="/tarefas"><Button size="sm" variant="outline"><ListChecks className="h-4 w-4" /> Abrir Gestão de Tarefas</Button></Link>
      </div>
      {loading ? (
        <div className="flex justify-center py-8"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : tasks.length === 0 ? (
        <Empty label="Nenhuma tarefa atribuída ao responsável." />
      ) : (
        <div className="bg-card border border-border rounded-xl divide-y divide-border">
          {tasks.map((t) => (
            <div key={t.id} className="p-3 flex items-center gap-2">
              {t.completed ? <CheckCircle2 className="h-4 w-4 text-secondary" /> : <Clock className="h-4 w-4 text-muted-foreground" />}
              <div className="flex-1 min-w-0">
                <p className={`text-sm ${t.completed ? "line-through text-muted-foreground" : "font-medium"}`}>{t.title}</p>
                <p className="text-[11px] text-muted-foreground">{t.client_name || ""} {t.due_date ? `· ${fmtDate(t.due_date)}` : ""}</p>
              </div>
              <Link to="/tarefas">
                <ExternalLink className="h-3.5 w-3.5 text-muted-foreground hover:text-primary" />
              </Link>
            </div>
          ))}
        </div>
      )}
      <div className="text-[11px] text-muted-foreground bg-muted/40 border border-border rounded-lg p-3">
        A integração com Google Agenda do responsável (marcos D-120 → D-1, resumo diário por e-mail e avisos de tarefas vencidas) para este módulo será ativada no próximo passo.
      </div>
    </div>
  );
}

function ComparativoTab({ renovation, onSave, toast }) {
  const propostas = useMemo(
    () => (renovation.mercado_segurador || []).filter((m) => m.status === "proposta_recebida"),
    [renovation.mercado_segurador]
  );
  const comp = renovation.comparativo || {};
  const [justification, setJustification] = useState(comp.justification || "");
  const [selected, setSelected] = useState(comp.selected_insurer || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setJustification(comp.justification || "");
    setSelected(comp.selected_insurer || "");
  }, [comp.selected_insurer, comp.justification]);

  const save = async () => {
    setSaving(true);
    const sel = propostas.find((p) => p.insurer_name === selected);
    try {
      await onSave({
        action: "set_comparativo",
        comparativo: {
          selected_insurer: selected,
          selected_premium: sel?.premium || 0,
          selected_commission: sel?.commission || 0,
          justification,
        },
      });
      toast({ title: "Proposta recomendada registrada" });
    } catch (e) {
      toast({ title: "Erro", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Somente seguradoras que apresentaram proposta (status "Proposta recebida").</p>
      {propostas.length === 0 ? <Empty label="Nenhuma proposta recebida ainda." /> : (
        <div className="bg-card border border-border rounded-xl overflow-x-auto shadow-soft">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-muted-foreground border-b border-border bg-muted/40">
                {["Seguradora", "Prêmio", "Comissão", "Franquias", "Validade", "Arquivo", "Recomendada"].map((h) => (
                  <th key={h} className="px-3 py-2.5 font-semibold uppercase tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {propostas.map((m) => (
                <tr key={m.id} className="border-b border-border/50 last:border-0">
                  <td className="px-3 py-2.5 font-medium">{m.insurer_name}</td>
                  <td className="px-3 py-2.5">{fmtBRL(m.premium)}</td>
                  <td className="px-3 py-2.5">{fmtBRL(m.commission)}</td>
                  <td className="px-3 py-2.5 text-muted-foreground max-w-[180px] truncate">{m.deductibles || "—"}</td>
                  <td className="px-3 py-2.5 text-muted-foreground">{m.validity || "—"}</td>
                  <td className="px-3 py-2.5">
                    {m.files && m.files.length > 0 ? m.files.map((f, i) => (
                      <a key={i} href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline mr-2"><FileText className="h-3 w-3" /> {f.name}</a>
                    )) : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <input type="radio" name="rec" checked={selected === m.insurer_name} onChange={() => setSelected(m.insurer_name)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {propostas.length > 0 && (
        <div className="bg-card border border-border rounded-xl p-4 space-y-2">
          <Label className="text-xs">Justificativa técnica da recomendação</Label>
          <Textarea rows={3} value={justification} onChange={(e) => setJustification(e.target.value)} placeholder="Explique a justificativa técnica para a proposta recomendada" />
          <div className="flex justify-end">
            <Button onClick={save} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1" />} Salvar recomendação
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function TimelineTab({ renovation }) {
  const events = renovation.timeline || [];
  return (
    <div className="bg-card border border-border rounded-xl p-4">
      {events.length === 0 ? <Empty label="Sem eventos registrados." /> : (
        <div className="space-y-3">
          {events.map((e) => (
            <div key={e.id} className="flex gap-3">
              <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
              <div className="flex-1">
                <p className="text-sm">{e.description}</p>
                <p className="text-[11px] text-muted-foreground">{fmtDateTime(e.timestamp)} · {e.user_name || e.user_email || "Sistema"}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Empty({ label }) {
  return <div className="text-sm text-muted-foreground text-center py-10 bg-card border border-border rounded-xl">{label}</div>;
}