import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { getUserDisplayName } from "@/lib/userDisplay";
import { channelLabels } from "@/lib/crmWorkspace";

const TIPOS = [
  { id: "visita", label: "Visita" },
  { id: "contato", label: "Contato" },
  { id: "tarefa", label: "Tarefa" },
];

// Formulário de agendamento de visita/contato. Reaproveita a entidade Task
// (stage "agenda") e os vínculos com cliente/oportunidade. Preenchido
// automaticamente a partir da ficha do lead quando aberto por lá.
export default function AtendimentoDialog({ open, onOpenChange, opp, user, vendedorOptions, defaultAssigneeEmail, onSaved }) {
  const { toast } = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const assignee = defaultAssigneeEmail || opp?.salesperson_email || user?.email || "";
    const v = vendedorOptions?.find((x) => x.email === assignee);
    setForm({
      attendance_type: opp?.current_insurer || opp?.current_policy_end_date ? "visita" : "contato",
      assignee_email: assignee,
      assignee_name: v?.label || getUserDisplayName(user),
      reseller_id: v?.reseller_id || user?.reseller_id || "",
      client_name: opp?.client_name || "",
      client_id: opp?.client_id || "",
      opportunity_id: opp?.id || "",
      date: (opp?.next_followup || "").slice(0, 10) || "",
      time: "",
      combinar: false,
      duration: "",
      location: opp?.city ? `${opp.city}${opp.state ? "/" + opp.state : ""}` : "",
      channel: "ligacao",
      objective: opp?.next_action || "",
      notes: "",
    });
  }, [open, opp, defaultAssigneeEmail, user]);

  if (!open || !form) return null;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const isVisita = form.attendance_type === "visita";
  const isContato = form.attendance_type === "contato";

  const handleSave = async () => {
    if (!form.client_name?.trim()) { toast({ title: "Informe o cliente/lead", variant: "destructive" }); return; }
    if (!form.date) { toast({ title: "Informe a data", variant: "destructive" }); return; }
    if (!form.objective?.trim()) { toast({ title: "Informe o objetivo", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const due = form.combinar ? form.date : (form.time ? `${form.date}T${form.time}:00` : form.date);
      const payload = {
        title: form.objective.trim(),
        description: form.notes,
        stage: "agenda",
        client_name: form.client_name.trim(),
        client_id: form.client_id || undefined,
        opportunity_id: form.opportunity_id || undefined,
        assignee_email: form.assignee_email,
        assignee_name: form.assignee_name,
        reseller_id: form.reseller_id || undefined,
        due_date: due,
        attendance_type: form.attendance_type,
        attendance_channel: isContato ? form.channel : undefined,
        attendance_location: isVisita ? form.location : undefined,
        attendance_duration: form.duration ? Number(form.duration) : undefined,
        notes: form.notes,
        priority: "medium",
        completed: false,
      };
      await base44.entities.Task.create(payload);
      toast({ title: "Atendimento agendado", description: "A atividade aparece na agenda da equipe e na ficha do lead." });
      onSaved?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Erro ao agendar", description: e?.message || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Agendar visita / contato</DialogTitle>
          <DialogDescription>Programe o atendimento e o próximo passo do lead. Os dados do cliente e do responsável vêm da ficha.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Tipo de atendimento *</Label>
              <Select value={form.attendance_type} onValueChange={(v) => set("attendance_type", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{TIPOS.map((t) => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Vendedor responsável *</Label>
              <Select value={form.assignee_email} onValueChange={(v) => { const x = vendedorOptions?.find((o) => o.email === v); set("assignee_email", v); set("assignee_name", x?.label || v); set("reseller_id", x?.reseller_id || ""); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{(vendedorOptions || []).map((v) => <SelectItem key={v.email} value={v.email}>{v.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Lead / oportunidade vinculado *</Label>
            <Input value={form.client_name} onChange={(e) => set("client_name", e.target.value)} placeholder="Nome do cliente ou lead" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Data *</Label>
              <Input type="date" value={form.date} onChange={(e) => set("date", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Horário</Label>
              <div className="flex items-center gap-2">
                <Input type="time" value={form.time} onChange={(e) => set("time", e.target.value)} disabled={form.combinar} className="flex-1" />
                <label className="flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
                  <input type="checkbox" checked={form.combinar} onChange={(e) => set("combinar", e.target.checked)} className="h-3.5 w-3.5" />
                  A combinar
                </label>
              </div>
            </div>
          </div>

          {isVisita && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Local da visita</Label>
                <Input value={form.location} onChange={(e) => set("location", e.target.value)} placeholder="Endereço / município" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Duração (min)</Label>
                <Input type="number" value={form.duration} onChange={(e) => set("duration", e.target.value)} placeholder="Opcional" />
              </div>
            </div>
          )}
          {isContato && (
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Canal do contato</Label>
              <Select value={form.channel} onValueChange={(v) => set("channel", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(channelLabels).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Objetivo *</Label>
            <Input value={form.objective} onChange={(e) => set("objective", e.target.value)} placeholder="Ex.: Apresentar cotação, coletar dados da fazenda..." />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Observações</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} placeholder="Contexto, materiais, pendências..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Salvando..." : "Agendar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}