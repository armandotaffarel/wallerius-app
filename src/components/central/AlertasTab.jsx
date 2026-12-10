import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { BellRing, CheckCircle2, Shield, Plus, ExternalLink, Users, CheckSquare, FileText, User, ClipboardCheck, Check, X } from "lucide-react";
import SalesCentralKpi from "@/components/central/SalesCentralKpi";
import { base44 } from "@/api/base44Client";
import { generateAlerts, DEFAULT_ALERT_RULES } from "@/lib/salesCentralData";
import { useToast } from "@/components/ui/use-toast";
import AlertaFormDialog from "@/components/central/AlertaFormDialog";

// Vinculação direta: ícone + label do módulo relacionado ao alerta
const LINK_META = {
  "/crm": { icon: Users, label: "CRM", className: "text-primary" },
  "/tarefas": { icon: CheckSquare, label: "Tarefa", className: "text-chart-4" },
  "/processo-cotacao": { icon: FileText, label: "Cotação", className: "text-chart-3" },
  "/clientes": { icon: User, label: "Cliente", className: "text-secondary" },
};

function getLinkMeta(link) {
  if (!link) return null;
  const key = Object.keys(LINK_META).find((k) => link.startsWith(k));
  return key ? LINK_META[key] : null;
}

const PRIORITY_STYLES = {
  critico: "bg-destructive/15 text-destructive border-destructive/30",
  alta: "bg-chart-5/15 text-chart-5 border-chart-5/30",
  atencao: "bg-chart-3/15 text-chart-3 border-chart-3/30",
  informativo: "bg-muted text-muted-foreground border-border",
};

export default function AlertasTab({ base, vendedores, isVendedor, isMaster, user, scopeEmail }) {
  const [alerts, setAlerts] = useState([]);
  const [rules, setRules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("aberto");
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  // Escopo efetivo: vendedor vê só os seus; master "Ver como" filtra pelo vendedor
  // selecionado; master sem seleção vê toda a equipe.
  const effectiveScope = scopeEmail || (isVendedor ? user?.email : null);

  const loadAlerts = async () => {
    try {
      const [al, rl] = await Promise.all([
        base44.entities.SalesAlert.list("-raised_at", 500).catch(() => []),
        base44.entities.SalesAlertRule.list("rule_type", 50).catch(() => []),
      ]);
      setAlerts(al);
      setRules(rl.length ? rl : DEFAULT_ALERT_RULES);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAlerts(); }, []);

  // Filtra pelo escopo do vendedor (próprio ou "Ver como"). Sem escopo, master
  // vê todos os alertas da equipe.
  const myAlerts = useMemo(() =>
    effectiveScope ? alerts.filter(a => a.vendedor_email === effectiveScope) : alerts,
  [alerts, effectiveScope]);

  // Gera alertas somente dos processos no CRM (oportunidades + tarefas vinculadas).
  // Vendedor/escopo vê apenas os seus; master sem seleção vê a equipe inteira.
  const newAlerts = useMemo(() => {
    const generated = generateAlerts(base, vendedores, alerts, rules);
    if (effectiveScope) return generated.filter((a) => a.vendedor_email === effectiveScope);
    return generated;
  }, [base, vendedores, alerts, rules, effectiveScope]);

  const allOpen = useMemo(() => {
    const open = myAlerts.filter((a) => a.status === "aberto");
    const existingKeys = new Set(open.map((a) => a.dedup_key));
    const fresh = newAlerts.filter((a) => !existingKeys.has(a.dedup_key));
    return [...fresh, ...open].sort((a, b) => {
      const order = { critico: 0, alta: 1, atencao: 2, informativo: 3 };
      return (order[a.priority] || 9) - (order[b.priority] || 9);
    });
  }, [myAlerts, newAlerts]);

  const resolved = useMemo(() => myAlerts.filter((a) => a.status === "resolvido"), [myAlerts]);
  const pendingCharges = useMemo(() => allOpen.filter((a) => a.requires_response && !a.response).length, [allOpen]);
  const filtered = filter === "aberto" ? allOpen : filter === "resolvido" ? resolved : filter === "cobranca" ? allOpen.filter((a) => a.requires_response) : allOpen;

  const persistNew = async () => {
    const existingKeys = new Set(alerts.map((a) => a.dedup_key));
    const fresh = newAlerts.filter((a) => !existingKeys.has(a.dedup_key));
    if (fresh.length === 0) return;
    try {
      const created = await base44.entities.SalesAlert.bulkCreate(fresh);
      setAlerts((prev) => [...created, ...prev]);
      toast({ title: `${fresh.length} novo(s) alerta(s) registrado(s)` });
    } catch (e) {
      toast({ title: "Erro ao registrar alertas", variant: "destructive" });
    }
  };

  const resolve = async (alert, status = "resolvido") => {
    try {
      if (alert.id) {
        await base44.entities.SalesAlert.update(alert.id, {
          status,
          resolved_at: new Date().toISOString(),
          resolved_by_email: user?.email,
          resolved_by_name: user?.full_name || "",
        });
        setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, status } : a)));
      } else {
        const created = await base44.entities.SalesAlert.create({
          ...alert,
          status,
          resolved_at: new Date().toISOString(),
          resolved_by_email: user?.email,
          resolved_by_name: user?.full_name || "",
        });
        setAlerts((prev) => [created, ...prev]);
      }
    } catch (e) {
      toast({ title: "Erro ao resolver alerta", variant: "destructive" });
    }
  };

  const respond = async (alert, response) => {
    try {
      const now = new Date().toISOString();
      if (alert.id) {
        await base44.entities.SalesAlert.update(alert.id, {
          response,
          responded_at: now,
          responded_by_email: user?.email,
          responded_by_name: user?.full_name || "",
          status: "resolvido",
          resolved_at: now,
          resolved_by_email: user?.email,
          resolved_by_name: user?.full_name || "",
        });
        setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, response, status: "resolvido" } : a)));
      } else {
        const created = await base44.entities.SalesAlert.create({
          ...alert,
          response,
          responded_at: now,
          responded_by_email: user?.email,
          responded_by_name: user?.full_name || "",
          status: "resolvido",
          resolved_at: now,
          resolved_by_email: user?.email,
          resolved_by_name: user?.full_name || "",
        });
        setAlerts((prev) => [created, ...prev]);
      }
    } catch (e) {
      toast({ title: "Erro ao registrar resposta", variant: "destructive" });
    }
  };

  const toggleRule = async (rule) => {
    const updated = { ...rule, is_active: !rule.is_active, updated_at: new Date().toISOString() };
    try {
      if (rule.id) {
        await base44.entities.SalesAlertRule.update(rule.id, updated);
      } else {
        const created = await base44.entities.SalesAlertRule.create(updated);
        updated.id = created.id;
      }
      setRules((prev) => prev.map((r) => (r.rule_type === rule.rule_type ? updated : r)));
    } catch (e) {
      toast({ title: "Erro ao atualizar regra", variant: "destructive" });
    }
  };

  const byCategory = useMemo(() => {
    const map = {};
    for (const a of allOpen) {
      map[a.category] = (map[a.category] || 0) + 1;
    }
    return map;
  }, [allOpen]);

  if (loading) {
    return <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 flex-1">
          <SalesCentralKpi icon={BellRing} label="Alertas Abertos" value={String(allOpen.length)} tone="red" />
          <SalesCentralKpi icon={CheckCircle2} label="Resolvidos" value={String(resolved.length)} tone="green" />
          <SalesCentralKpi icon={ClipboardCheck} label="Cobranças Pendentes" value={String(pendingCharges)} tone="orange" />
          {isMaster && <SalesCentralKpi icon={Shield} label="Regras Ativas" value={String(rules.filter((r) => r.is_active).length)} tone="blue" sub={`${rules.length} regras`} />}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isMaster && newAlerts.length > 0 && (
            <button onClick={persistNew} className="h-9 px-3 rounded-md bg-muted text-foreground text-xs font-medium hover:bg-muted/80">
              Registrar {newAlerts.length} novo(s)
            </button>
          )}
          {isMaster && (
            <button onClick={() => setCreateDialogOpen(true)} className="h-9 px-3 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:bg-primary/90 inline-flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Criar Alerta
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Central de Alertas */}
        <div className="lg:col-span-2 bg-card border border-border rounded-xl shadow-soft overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <h3 className="text-sm font-heading font-semibold flex items-center gap-2"><BellRing className="h-4 w-4 text-destructive" /> {isVendedor ? "Meus Alertas" : "Central de Alertas"}</h3>
            <div className="flex items-center gap-1 bg-muted/60 rounded-lg p-0.5">
              {["aberto", "cobranca", "resolvido"].map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={`px-2.5 py-1 rounded text-xs font-medium ${filter === f ? "bg-card shadow-soft text-foreground" : "text-muted-foreground"}`}>{f === "aberto" ? "Abertos" : f === "cobranca" ? "Cobranças" : "Resolvidos"}</button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-border/60 max-h-[500px] overflow-y-auto kanban-scrollbar">
            {filtered.map((a, i) => {
              const linkMeta = getLinkMeta(a.context_link);
              const LinkIcon = linkMeta?.icon;
              const canOpen = !!a.context_link && a.status === "aberto";
              return (
                <div key={a.id || a.dedup_key || i} className={`px-4 py-3 flex items-start gap-3 ${canOpen ? "hover:bg-muted/40 cursor-pointer" : "hover:bg-muted/30"}`} onClick={() => canOpen && navigate(a.context_link)}>
                  <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border uppercase shrink-0 mt-0.5 ${PRIORITY_STYLES[a.priority] || PRIORITY_STYLES.informativo}`}>{a.priority}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium">{a.is_manual && a.message ? a.message : a.rule_label}</p>
                      {a.alert_kind === "cobranca" && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-destructive/10 text-destructive shrink-0">
                          <ClipboardCheck className="h-3 w-3" /> Cobrança
                        </span>
                      )}
                      {linkMeta && (
                        <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded bg-muted ${linkMeta.className} shrink-0`}>
                          {LinkIcon && <LinkIcon className="h-3 w-3" />}
                          {linkMeta.label}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {a.context_label && `${a.context_label} · `}
                      {a.vendedor_name || "Equipe"}
                      {a.is_manual && a.created_by_name && ` · por ${a.created_by_name}`}
                      {a.due_date && a.status === "aberto" && ` · Prazo: ${new Date(a.due_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}`}
                    </p>
                  </div>
                  {a.status === "aberto" && (
                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {a.requires_response && !a.response ? (
                        <>
                          <button onClick={() => respond(a, "sim")} className="text-[11px] text-secondary hover:text-secondary/80 px-2 py-1 rounded bg-secondary/10 hover:bg-secondary/20 font-semibold inline-flex items-center gap-1">
                            <Check className="h-3 w-3" /> Sim
                          </button>
                          <button onClick={() => respond(a, "nao")} className="text-[11px] text-destructive hover:text-destructive/80 px-2 py-1 rounded bg-destructive/10 hover:bg-destructive/20 font-semibold inline-flex items-center gap-1">
                            <X className="h-3 w-3" /> Não
                          </button>
                        </>
                      ) : (
                        <>
                          {a.context_link && (
                            <button onClick={() => navigate(a.context_link)} className="text-[11px] text-primary hover:text-primary/80 px-1.5 py-0.5 rounded hover:bg-primary/10 font-medium inline-flex items-center gap-1" title={`Abrir no ${linkMeta?.label || "módulo"}`}>
                              <ExternalLink className="h-3 w-3" /> Abrir
                            </button>
                          )}
                          <button onClick={() => resolve(a, "ignorado")} className="text-[11px] text-muted-foreground hover:text-foreground px-1.5 py-0.5 rounded hover:bg-muted">Ignorar</button>
                          <button onClick={() => resolve(a, "resolvido")} className="text-[11px] text-secondary hover:text-secondary/80 px-1.5 py-0.5 rounded hover:bg-secondary/10 font-medium">Resolver</button>
                        </>
                      )}
                    </div>
                  )}
                  {a.status === "resolvido" && (
                    a.requires_response ? (
                      <span className={`text-[11px] shrink-0 inline-flex items-center gap-1 ${a.response === "sim" ? "text-secondary" : "text-destructive"}`}>
                        {a.response === "sim" ? <><Check className="h-3 w-3" /> Sim</> : <><X className="h-3 w-3" /> Não</>}
                      </span>
                    ) : <span className="text-[11px] text-secondary shrink-0">✓ Resolvido</span>
                  )}
                </div>
              );
            })}
            {filtered.length === 0 && <p className="text-sm text-muted-foreground text-center py-10">{filter === "aberto" ? "Nenhum alerta aberto. 🎉" : filter === "resolvido" ? "Nenhum alerta resolvido ainda." : "Nenhuma cobrança pendente."}</p>}
          </div>
        </div>

        <div className="space-y-4">
          {/* Resumo por tipo */}
          <div className="bg-card border border-border rounded-xl shadow-soft p-4">
            <h3 className="text-sm font-heading font-semibold mb-3">Resumo por Tipo</h3>
            <div className="space-y-2">
              {Object.entries(byCategory).map(([cat, count]) => (
                <div key={cat} className="flex items-center justify-between">
                  <span className="text-xs font-medium capitalize text-muted-foreground">{cat}</span>
                  <span className="text-sm font-semibold">{count}</span>
                </div>
              ))}
              {Object.keys(byCategory).length === 0 && <p className="text-xs text-muted-foreground text-center py-2">Sem alertas abertos.</p>}
            </div>
          </div>

          {/* Regras ativas — só master */}
          {isMaster && (
            <div className="bg-card border border-border rounded-xl shadow-soft p-4">
              <h3 className="text-sm font-heading font-semibold mb-3 flex items-center gap-2"><Shield className="h-4 w-4 text-primary" /> Regras de Alerta</h3>
              <div className="space-y-2 max-h-[280px] overflow-y-auto kanban-scrollbar">
                {rules.map((r) => (
                  <div key={r.rule_type} className="flex items-center justify-between gap-2 py-1.5">
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{r.label}</p>
                      <p className="text-[10px] text-muted-foreground capitalize">{r.priority} · {r.category}</p>
                    </div>
                    <button
                      onClick={() => toggleRule(r)}
                      className={`w-9 h-5 rounded-full relative transition-colors shrink-0 ${r.is_active ? "bg-secondary" : "bg-muted"}`}
                    >
                      <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${r.is_active ? "left-4" : "left-0.5"}`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {isMaster && (
        <AlertaFormDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
          vendedores={vendedores}
          user={user}
          onCreated={loadAlerts}
        />
      )}
    </div>
  );
}