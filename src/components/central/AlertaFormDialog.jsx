import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// Vínculo opcional do alerta a um registro do CRM ou Tarefa.
// Quando selecionado, preenche context_label e context_link automaticamente,
// permitindo que o vendedor clique no alerta e vá direto ao registro.
export default function AlertaFormDialog({ open, onOpenChange, vendedores, user, onCreated }) {
  const [selected, setSelected] = useState([]);
  const [alertKind, setAlertKind] = useState("aviso"); // aviso | cobranca
  const [priority, setPriority] = useState("atencao");
  const [category, setCategory] = useState("operacional");
  const [message, setMessage] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [linkType, setLinkType] = useState("none"); // none | crm | task
  const [linkTargetId, setLinkTargetId] = useState("");
  const [opportunities, setOpportunities] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loadingLinks, setLoadingLinks] = useState(false);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setSelected([]);
      setAlertKind("aviso");
      setPriority("atencao");
      setCategory("operacional");
      setMessage("");
      setDueDate("");
      setLinkType("none");
      setLinkTargetId("");
    }
  }, [open]);

  // Carrega oportunidades e tarefas dos vendedores selecionados para vincular o alerta.
  useEffect(() => {
    if (!open || linkType === "none") return;
    let cancelled = false;
    (async () => {
      setLoadingLinks(true);
      try {
        if (linkType === "crm") {
          const list = await base44.entities.CRMOpportunity.list("-updated_date", 500).catch(() => []);
          if (cancelled) return;
          const filtered = selected.length
            ? list.filter((o) => selected.includes(o.salesperson_email))
            : list;
          setOpportunities(filtered.filter((o) => !["won", "lost"].includes(o.stage)));
        } else if (linkType === "task") {
          const list = await base44.entities.Task.list("-updated_date", 500).catch(() => []);
          if (cancelled) return;
          const filtered = selected.length
            ? list.filter((t) => selected.includes(t.assignee_email))
            : list;
          setTasks(filtered.filter((t) => !t.completed));
        }
      } finally {
        if (!cancelled) setLoadingLinks(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, linkType, selected.join(",")]);

  const toggleVendedor = (email) => {
    setSelected(prev => prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]);
  };

  const selectAll = () => {
    if (selected.length === vendedores.length) setSelected([]);
    else setSelected(vendedores.map(v => v.email));
  };

  const linkOptions = useMemo(() => {
    if (linkType === "crm") return opportunities;
    if (linkType === "task") return tasks;
    return [];
  }, [linkType, opportunities, tasks]);

  const selectedLink = useMemo(() => {
    if (!linkTargetId) return null;
    return linkOptions.find((o) => o.id === linkTargetId) || null;
  }, [linkOptions, linkTargetId]);

  // Monta context_label e context_link a partir do registro vinculado.
  const buildContext = () => {
    if (linkType === "none" || !selectedLink) return { context_label: "Alerta do Gestor", context_link: "" };
    if (linkType === "crm") {
      return {
        context_label: selectedLink.client_name || "Oportunidade CRM",
        context_link: "/crm",
      };
    }
    if (linkType === "task") {
      return {
        context_label: selectedLink.title + (selectedLink.client_name ? ` — ${selectedLink.client_name}` : ""),
        context_link: "/tarefas",
      };
    }
    return { context_label: "Alerta do Gestor", context_link: "" };
  };

  const submit = async () => {
    if (selected.length === 0 || !message.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const ctx = buildContext();
      const alerts = selected.map(email => {
        const v = vendedores.find(x => x.email === email);
        return {
          rule_type: "manual_master",
          rule_label: message.trim().slice(0, 120),
          message: message.trim(),
          alert_kind: alertKind,
          requires_response: alertKind === "cobranca",
          due_date: alertKind === "cobranca" ? dueDate || undefined : undefined,
          priority,
          category,
          vendedor_email: email,
          vendedor_name: v?.nickname || v?.full_name || "",
          status: "aberto",
          raised_at: now,
          is_manual: true,
          created_by_email: user?.email,
          created_by_name: user?.full_name || "",
          context_label: ctx.context_label,
          context_link: ctx.context_link,
        };
      });
      await base44.entities.SalesAlert.bulkCreate(alerts);
      toast({ title: `${alerts.length} alerta(s) criado(s)` });
      onCreated?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Erro ao criar alerta", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Criar Alerta para Vendedor(es)</DialogTitle>
          <DialogDescription>Selecione um ou mais vendedores e escreva a mensagem do alerta. O alerta aparecerá na aba Alertas de cada destinatário.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label>Destinatários ({selected.length} selecionado(s))</Label>
              <button onClick={selectAll} className="text-xs text-primary hover:underline">
                {selected.length === vendedores.length ? "Limpar seleção" : "Selecionar todos"}
              </button>
            </div>
            <div className="border border-border rounded-lg p-2 max-h-40 overflow-y-auto space-y-0.5">
              {vendedores.map(v => (
                <label key={v.email} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-muted/50 cursor-pointer">
                  <input type="checkbox" checked={selected.includes(v.email)} onChange={() => toggleVendedor(v.email)} className="h-4 w-4 rounded" />
                  <span className="text-sm">{v.nickname || v.full_name || v.email}</span>
                </label>
              ))}
              {vendedores.length === 0 && <p className="text-xs text-muted-foreground text-center py-2">Nenhum vendedor disponível.</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <Select value={alertKind} onValueChange={setAlertKind}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="aviso">Aviso (informativo)</SelectItem>
                <SelectItem value="cobranca">Cobrança (resposta obrigatória)</SelectItem>
              </SelectContent>
            </Select>
            {alertKind === "cobranca" && (
              <p className="text-[11px] text-muted-foreground">O vendedor deverá responder Sim ou Não antes de resolver o alerta.</p>
            )}
          </div>
          {alertKind === "cobranca" && (
            <div className="space-y-1.5">
              <Label>Prazo para resposta (opcional)</Label>
              <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Prioridade</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="critico">Crítico</SelectItem>
                  <SelectItem value="alta">Alta</SelectItem>
                  <SelectItem value="atencao">Atenção</SelectItem>
                  <SelectItem value="informativo">Informativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="contato">Contato</SelectItem>
                  <SelectItem value="cotacao">Cotação</SelectItem>
                  <SelectItem value="prazo">Prazo</SelectItem>
                  <SelectItem value="meta">Meta</SelectItem>
                  <SelectItem value="risco">Risco</SelectItem>
                  <SelectItem value="operacional">Operacional</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Vínculo opcional com CRM ou Tarefa */}
          <div className="space-y-1.5">
            <Label>Vincular a registro (opcional)</Label>
            <Select value={linkType} onValueChange={(v) => { setLinkType(v); setLinkTargetId(""); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sem vínculo</SelectItem>
                <SelectItem value="crm">Oportunidade do CRM</SelectItem>
                <SelectItem value="task">Tarefa / Compromisso</SelectItem>
              </SelectContent>
            </Select>
            {linkType !== "none" && (
              <Select value={linkTargetId} onValueChange={setLinkTargetId} disabled={loadingLinks || linkOptions.length === 0}>
                <SelectTrigger>
                  <SelectValue placeholder={loadingLinks ? "Carregando..." : linkOptions.length === 0 ? "Nenhum registro disponível" : "Selecione..."} />
                </SelectTrigger>
                <SelectContent>
                  {linkType === "crm" && opportunities.map(o => (
                    <SelectItem key={o.id} value={o.id}>
                      {o.client_name} — {o.salesperson_name || "Sem vendedor"} ({o.stage})
                    </SelectItem>
                  ))}
                  {linkType === "task" && tasks.map(t => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.title}{t.client_name ? ` — ${t.client_name}` : ""}{t.assignee_name ? ` · ${t.assignee_name}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {linkType !== "none" && selected.length === 0 && (
              <p className="text-[11px] text-muted-foreground">Dica: selecione vendedores acima para filtrar os registros vinculados.</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Mensagem</Label>
            <Textarea value={message} onChange={e => setMessage(e.target.value)} rows={4} placeholder="Escreva a mensagem do alerta que o vendedor verá..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancelar</Button>
          <Button onClick={submit} disabled={saving || selected.length === 0 || !message.trim()}>
            {saving ? "Criando..." : `Criar Alerta${selected.length > 0 ? ` (${selected.length})` : ""}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}