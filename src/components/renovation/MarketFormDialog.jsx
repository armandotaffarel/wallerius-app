import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectTrigger, SelectValue, SelectContent, SelectItem
} from "@/components/ui/select";
import { Loader2, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { MERCADO_STATUS } from "@/lib/renovationConstants";

const emptyEntry = {
  insurer_name: "",
  contact: "",
  email: "",
  send_channel: "",
  market_reservation_date: "",
  reservation_status: "",
  quotation_sent_date: "",
  status: "nao_iniciada",
  last_return_date: "",
  additional_info_requested: "",
  current_pendency: "",
  pendency_responsible: "",
  deadline: "",
  last_followup_date: "",
  proposal_number: "",
  premium: 0,
  commission: 0,
  deductibles: "",
  validity: "",
  files: [],
  notes: "",
  negation_reason: "",
};

// Formulário de entrada de mercado segurador (uma seguradora consultada).
// Exige motivo da recusa quando status = "Negativa".
export default function MarketFormDialog({ open, onClose, onSave, initial, insurers }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const [entry, setEntry] = useState(initial || emptyEntry);
  const [uploading, setUploading] = useState(false);

  const setF = (k, v) => setEntry((e) => ({ ...e, [k]: v }));

  const addFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      setEntry((s) => ({ ...s, files: [...(s.files || []), { name: file.name, url: file_url }] }));
    } catch {
      toast({ title: "Falha no upload", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const removeFile = (idx) => setEntry((s) => ({ ...s, files: (s.files || []).filter((_, i) => i !== idx) }));

  const submit = async () => {
    if (!entry.insurer_name) {
      toast({ title: "Informe a seguradora", variant: "destructive" });
      return;
    }
    if (entry.status === "negativa" && !entry.negation_reason) {
      toast({ title: "Informe o motivo da recusa (Negativa)", variant: "destructive" });
      return;
    }
    setSaving(true);
    await onSave(entry);
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{initial ? "Editar seguradora consultada" : "Adicionar seguradora consultada"}</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Seguradora *</Label>
            {insurers && insurers.length > 0 ? (
              <Select value={entry.insurer_name} onValueChange={(v) => setF("insurer_name", v)}>
                <SelectTrigger><SelectValue placeholder="Selecione a seguradora" /></SelectTrigger>
                <SelectContent className="max-h-72">
                  {insurers.map((i) => <SelectItem key={i.id} value={i.name}>{i.name}</SelectItem>)}
                </SelectContent>
              </Select>
            ) : (
              <Input value={entry.insurer_name} onChange={(e) => setF("insurer_name", e.target.value)} />
            )}
          </div>
          <div className="space-y-1.5">
            <Label>Subscritor / contato</Label>
            <Input value={entry.contact} onChange={(e) => setF("contact", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>E-mail</Label>
            <Input value={entry.email} onChange={(e) => setF("email", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Canal de envio</Label>
            <Input value={entry.send_channel} onChange={(e) => setF("send_channel", e.target.value)} placeholder="Portal, e-mail, corretor..." />
          </div>
          <div className="space-y-1.5">
            <Label>Data da reserva de mercado</Label>
            <Input type="date" value={entry.market_reservation_date} onChange={(e) => setF("market_reservation_date", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Situação da reserva</Label>
            <Input value={entry.reservation_status} onChange={(e) => setF("reservation_status", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Data de envio da cotação</Label>
            <Input type="date" value={entry.quotation_sent_date} onChange={(e) => setF("quotation_sent_date", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Status *</Label>
            <Select value={entry.status} onValueChange={(v) => setF("status", v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent className="max-h-72">
                {MERCADO_STATUS.map((m) => <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Data do último retorno</Label>
            <Input type="date" value={entry.last_return_date} onChange={(e) => setF("last_return_date", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Data do último follow-up</Label>
            <Input type="date" value={entry.last_followup_date} onChange={(e) => setF("last_followup_date", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Pendência atual</Label>
            <Input value={entry.current_pendency} onChange={(e) => setF("current_pendency", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Responsável pela pendência</Label>
            <Input value={entry.pendency_responsible} onChange={(e) => setF("pendency_responsible", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Prazo</Label>
            <Input type="date" value={entry.deadline} onChange={(e) => setF("deadline", e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Informações adicionais solicitadas</Label>
            <Textarea rows={2} value={entry.additional_info_requested} onChange={(e) => setF("additional_info_requested", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Nº da proposta</Label>
            <Input value={entry.proposal_number} onChange={(e) => setF("proposal_number", e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Validade da proposta</Label>
            <Input value={entry.validity} onChange={(e) => setF("validity", e.target.value)} placeholder="Ex: 30 dias, 15/09/2026..." />
          </div>
          <div className="space-y-1.5">
            <Label>Prêmio (R$)</Label>
            <Input type="number" value={entry.premium} onChange={(e) => setF("premium", Number(e.target.value) || 0)} />
          </div>
          <div className="space-y-1.5">
            <Label>Comissão (R$)</Label>
            <Input type="number" value={entry.commission} onChange={(e) => setF("commission", Number(e.target.value) || 0)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Franquias</Label>
            <Input value={entry.deductibles} onChange={(e) => setF("deductibles", e.target.value)} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Arquivos</Label>
            <div className="flex flex-wrap gap-2 items-center">
              {(entry.files || []).map((f, i) => (
                <span key={i} className="inline-flex items-center gap-1 text-xs bg-muted rounded px-2 py-1">
                  {f.name}
                  <button type="button" onClick={() => removeFile(i)} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              ))}
              <label className="text-xs text-primary hover:underline cursor-pointer">
                {uploading ? <Loader2 className="h-3 w-3 inline animate-spin" /> : "+ anexar"}
                <input type="file" className="hidden" onChange={addFile} />
              </label>
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Observações</Label>
            <Textarea rows={2} value={entry.notes} onChange={(e) => setF("notes", e.target.value)} />
          </div>
          {entry.status === "negativa" && (
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Motivo da recusa *</Label>
              <Textarea rows={2} value={entry.negation_reason} onChange={(e) => setF("negation_reason", e.target.value)} />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}