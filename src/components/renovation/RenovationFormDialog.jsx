import { useState, useMemo, useRef, useEffect } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem
} from "@/components/ui/select";
import { Loader2, Paperclip, X, BellRing, UploadCloud } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useOutletContext } from "react-router-dom";
import { ETAPAS, BLOQUEIOS, PRIORIDADES } from "@/lib/renovationConstants";

// Destinatário padrão do lembrete — Lucas Salin (gestor das renovações empresariais).
const LUCAS_EMAIL = "lucas@walleriusseguros.com.br";

// Diálogo de novo processo de renovação empresarial.
// Reutiliza Client, Policy, Insurer, InsuranceLine e User já existentes —
// nenhum cadastro paralelo é criado. O nº de processo é gerado automaticamente
// pela função backend renovationAction (Counter incremental), imutável.
export default function RenovationFormDialog({ open, onClose, onCreated, clients, policies, insurers, insuranceLines, users, initialEtapa }) {
  const { user } = useOutletContext() || {};
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);
  const [form, setForm] = useState({
    client_name: "",
    policy_id: "",
    insurer: "",
    insurance_line: "",
    risk_type: "",
    due_date: "",
    prazo_resolucao: "",
    etapa: "planejamento",
    bloqueio: "sem_bloqueio",
    priority: "media",
    responsible_email: user?.email || "",
    notes: "",
    attachment_url: "",
    attachment_name: "",
    reminder_enabled: false,
    reminder_date: "",
    reminder_email: LUCAS_EMAIL,
  });

  // Cliente é digitado livremente — nem todo cliente tem cadastro no sistema.
  // A apólice, quando selecionada, continua opcional e preenche ramo/seguradora/vigência.
  const policyOptions = policies;
  const policy = useMemo(() => policyOptions.find((p) => p.id === form.policy_id), [policyOptions, form.policy_id]);
  const responsibleUser = users.find((u) => u.email === form.responsible_email);
  // Lista de nomes de seguradoras para autocomplete (datalist nativo, leve).
  const insurerNames = (insurers || []).map((i) => i.name).filter(Boolean);

  const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Quando o diálogo abre, aplica a etapa inicial sugerida (se vier de um bloco).
  useEffect(() => {
    if (open && initialEtapa) setForm((f) => ({ ...f, etapa: initialEtapa }));
  }, [open, initialEtapa]);

  const onPolicyChange = (pid) => {
    const p = policyOptions.find((x) => x.id === pid);
    setForm((f) => ({
      ...f,
      policy_id: pid,
      insurer: p?.insurer || f.insurer || "",
      premium_current: p?.premium || p?.net_premium || 0,
      coverage_start: p?.start_date || "",
      coverage_end: p?.end_date || "",
      due_date: p?.end_date || f.due_date || "",
    }));
  };

  // Upload do anexo via integração Core.UploadFile.
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) {
      toast({ title: "Arquivo muito grande", description: "Máximo de 10MB.", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const res = await base44.integrations.Core.UploadFile({ file: f });
      setForm((s) => ({ ...s, attachment_url: res.file_url, attachment_name: f.name }));
      toast({ title: "Arquivo anexado", description: f.name });
    } catch (err) {
      toast({ title: "Falha no upload", description: err?.message || "Tente novamente.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const removeFile = () => {
    setForm((s) => ({ ...s, attachment_url: "", attachment_name: "" }));
    if (fileRef.current) fileRef.current.value = "";
  };

  const submit = async () => {
    if (!form.client_name.trim()) {
      toast({ title: "Informe o nome do cliente", variant: "destructive" });
      return;
    }
    if (!form.due_date) {
      toast({ title: "Informe a data de vencimento da apólice", variant: "destructive" });
      return;
    }
    if (form.reminder_enabled && !form.reminder_date) {
      toast({ title: "Informe a data do lembrete", variant: "destructive" });
      return;
    }
    if (form.reminder_enabled && !form.reminder_email.trim()) {
      toast({ title: "Informe o destinatário do lembrete", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        client_id: "",
        client_cpf_cnpj: "",
        policy_number: policy?.policy_number || "",
        responsible_name: responsibleUser?.nickname || responsibleUser?.display_name || responsibleUser?.full_name || responsibleUser?.email || user?.email,
        reseller_id: user?.reseller_id || "",
        grupo_id: user?.grupo_id || "",
        // Limpa campos de lembrete quando desabilitado.
        reminder_date: form.reminder_enabled ? form.reminder_date : "",
        reminder_email: form.reminder_enabled ? form.reminder_email : "",
      };
      const res = await base44.functions.invoke("renovationAction", { action: "create", ...payload });
      if (res.data?.error) throw new Error(res.data.error);
      toast({
        title: "Processo criado",
        description: `Nº ${res.data?.renovation?.process_number || ""}${form.reminder_enabled ? " · Lembrete agendado" : ""}`,
      });
      onCreated?.(res.data?.renovation);
      setForm({
        client_name: "", policy_id: "", insurer: "", insurance_line: "", risk_type: "", due_date: "", prazo_resolucao: "",
        etapa: "planejamento", bloqueio: "sem_bloqueio", priority: "media",
        responsible_email: user?.email || "", notes: "",
        attachment_url: "", attachment_name: "",
        reminder_enabled: false, reminder_date: "", reminder_email: LUCAS_EMAIL,
      });
      if (fileRef.current) fileRef.current.value = "";
      onClose?.();
    } catch (e) {
      toast({ title: "Erro ao criar processo", description: e.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo processo de renovação empresarial</DialogTitle>
          <DialogDescription>
            Digite o nome do cliente (não é necessário cadastro prévio). A apólice vigente é opcional. O número do processo é gerado automaticamente.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Cliente *</Label>
            <Input
              value={form.client_name}
              onChange={(e) => setF("client_name", e.target.value)}
              placeholder="Digite o nome do cliente"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Apólice vigente (opcional)</Label>
            <Select value={form.policy_id} onValueChange={onPolicyChange}>
              <SelectTrigger><SelectValue placeholder="Selecione a apólice vigente (opcional)" /></SelectTrigger>
              <SelectContent className="max-h-72">
                {policyOptions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.policy_number || p.id} {p.insurer ? `· ${p.insurer}` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Seguradora</Label>
            <Input
              value={form.insurer}
              onChange={(e) => setF("insurer", e.target.value)}
              placeholder="Digite ou selecione a seguradora"
              list="renov-insurers"
            />
            <datalist id="renov-insurers">
              {insurerNames.map((n) => <option key={n} value={n} />)}
            </datalist>
          </div>
          <div className="space-y-1.5">
            <Label>Ramo</Label>
            <Input value={form.insurance_line} onChange={(e) => setF("insurance_line", e.target.value)} placeholder={policy?.insurance_line || "—"} />
          </div>

          <div className="space-y-1.5">
            <Label>Tipo de risco</Label>
            <Input value={form.risk_type} onChange={(e) => setF("risk_type", e.target.value)} placeholder="Ex: Incêndio, Equipamentos, RC..." />
          </div>

          <div className="space-y-1.5">
            <Label>Vencimento da apólice *</Label>
            <Input type="date" value={form.due_date} onChange={(e) => setF("due_date", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Prazo de resolução (cliente)</Label>
            <Input type="date" value={form.prazo_resolucao} onChange={(e) => setF("prazo_resolucao", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Responsável</Label>
            <Select value={form.responsible_email} onValueChange={(v) => setF("responsible_email", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                {users.map((u) => (
                  <SelectItem key={u.email} value={u.email}>{u.nickname || u.display_name || u.full_name || u.email}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Etapa inicial</Label>
            <Select value={form.etapa} onValueChange={(v) => setF("etapa", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ETAPAS.map((e) => <SelectItem key={e.key} value={e.key}>{e.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Bloqueio atual</Label>
            <Select value={form.bloqueio} onValueChange={(v) => setF("bloqueio", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{BLOQUEIOS.map((b) => <SelectItem key={b.key} value={b.key}>{b.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Prioridade</Label>
            <Select value={form.priority} onValueChange={(v) => setF("priority", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{PRIORIDADES.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
          </div>

          {/* Anexo de arquivo */}
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Anexar arquivo</Label>
            {form.attachment_url ? (
              <div className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2">
                <Paperclip className="h-4 w-4 text-primary shrink-0" />
                <a href={form.attachment_url} target="_blank" rel="noreferrer" className="text-sm text-primary hover:underline truncate flex-1">
                  {form.attachment_name || "arquivo"}
                </a>
                <button type="button" onClick={removeFile} className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  onChange={onFile}
                  disabled={uploading || saving}
                  className="block w-full text-xs text-muted-foreground
                    file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0
                    file:text-sm file:font-medium file:bg-primary file:text-primary-foreground
                    hover:file:bg-primary/90 cursor-pointer"
                />
                {uploading && (
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <UploadCloud className="h-3 w-3 animate-pulse" /> Enviando arquivo…
                  </p>
                )}
              </>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label>Observações</Label>
            <Textarea rows={2} value={form.notes} onChange={(e) => setF("notes", e.target.value)} />
          </div>

          {/* Bloco de lembrete por e-mail */}
          <div className="sm:col-span-2 rounded-lg border border-border bg-muted/30 p-3 space-y-3">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-border"
                checked={form.reminder_enabled}
                onChange={(e) => setF("reminder_enabled", e.target.checked)}
              />
              <BellRing className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold">Agendar lembrete por e-mail ao responsável</span>
            </label>
            {form.reminder_enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-6">
                <div className="space-y-1.5">
                  <Label>Data do lembrete *</Label>
                  <Input type="date" value={form.reminder_date} onChange={(e) => setF("reminder_date", e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Enviar para (e-mail) *</Label>
                  <Select value={form.reminder_email} onValueChange={(v) => setF("reminder_email", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent className="max-h-72">
                      {users.map((u) => (
                        <SelectItem key={u.email} value={u.email}>{u.nickname || u.display_name || u.full_name || u.email}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="sm:col-span-2 text-[11px] text-muted-foreground leading-relaxed">
                  O e-mail será enviado automaticamente na data escolhida com o assunto:<br />
                  <span className="font-mono text-foreground/70">
                    LEMBRETE - RENOVAÇÃO EMPRESARIAL (CLIENTE, SEGURADORA, VIGÊNCIA, DIAS RESTANTES)
                  </span>
                </p>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={submit} disabled={saving || uploading}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
            Criar processo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}