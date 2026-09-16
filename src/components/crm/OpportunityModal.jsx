import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import CurrencyInput from "@/components/shared/CurrencyInput";
import OpportunityDocumentsUpload from "./OpportunityDocumentsUpload";
import { useToast } from "@/components/ui/use-toast";
import { validateNextFollowup } from "@/lib/dateValidation";

const empty = { client_name: "", client_phone: "", client_email: "", product: "rural", stage: "lead", estimated_premium: "", next_followup: "", origin: "prospecting", prospection_agent_name: "", first_contact_date: "", first_contact_return_date: "", conversation_notes: "", notes: "", documents: [] };

const products = [
  { v: "rural", l: "Seguro Rural" }, { v: "equipment", l: "Equipamentos Agrícolas" },
  { v: "patrimonial", l: "Patrimonial Rural" }, { v: "fleet", l: "Frota" },
  { v: "life", l: "Vida em Grupo" }, { v: "auto", l: "Auto" },
  { v: "liability", l: "RC Geral" }, { v: "other", l: "Outros" },
];
const stages = [
  { v: "lead", l: "Lead" }, { v: "contact", l: "Contato realizado" },
  { v: "proposal", l: "Proposta enviada" }, { v: "negotiation", l: "Negociação" },
  { v: "won", l: "Fechado — Ganho" }, { v: "lost", l: "Fechado — Perdido" },
];
const origins = [
  { v: "indication", l: "Indicação" }, { v: "pivot", l: "Cliente pivô" },
  { v: "prospecting", l: "Prospecção ativa" }, { v: "whatsapp", l: "WhatsApp" },
  { v: "event", l: "Evento" }, { v: "other", l: "Outro" },
];

export default function OpportunityModal({ open, onOpenChange, opp, onSave }) {
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    setForm(opp ? { ...empty, ...opp, estimated_premium: opp.estimated_premium || "" } : empty);
    setValidationError("");
  }, [opp, open]);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Validação de data de retorno — bloqueia salvar se no passado.
    const dateErr = validateNextFollowup(form.next_followup);
    if (dateErr) {
      setValidationError(dateErr);
      toast({ title: "Data inválida", description: dateErr, variant: "destructive" });
      return;
    }
    setValidationError("");
    setSaving(true);
    await onSave({ ...form, estimated_premium: Number(form.estimated_premium) || 0 });
    setSaving(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{opp ? "Editar Oportunidade" : "Nova Oportunidade"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label className="text-xs">Nome do Cliente / Produtor *</Label>
            <Input required value={form.client_name} onChange={e => set("client_name", e.target.value)} className="bg-muted/50" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Telefone / WhatsApp</Label>
              <Input value={form.client_phone} onChange={e => set("client_phone", e.target.value)} className="bg-muted/50" placeholder="(00) 90000-0000" />
            </div>
            <div>
              <Label className="text-xs">E-mail</Label>
              <Input type="email" value={form.client_email} onChange={e => set("client_email", e.target.value)} className="bg-muted/50" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Produto</Label>
              <Select value={form.product} onValueChange={v => set("product", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>{products.map(p => <SelectItem key={p.v} value={p.v}>{p.l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Estágio</Label>
              <Select value={form.stage} onValueChange={v => set("stage", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                <SelectContent>{stages.map(s => <SelectItem key={s.v} value={s.v}>{s.l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Prêmio Estimado (R$)</Label>
              <CurrencyInput value={form.estimated_premium} onChange={v => set("estimated_premium", v)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Data de Retorno (opcional)</Label>
              <Input type="date" value={form.next_followup} onChange={e => { set("next_followup", e.target.value); setValidationError(""); }} className="bg-muted/50" />
              {form.next_followup && form.next_followup < new Date().toISOString().slice(0, 10) && (
                <p className="text-[11px] text-destructive mt-1">Data no passado não é permitida.</p>
              )}
            </div>
          </div>
          <div>
            <Label className="text-xs">Origem do Lead</Label>
            <Select value={form.origin} onValueChange={v => set("origin", v)}>
              <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
              <SelectContent>{origins.map(o => <SelectItem key={o.v} value={o.v}>{o.l}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Quem fez a prospecção (nome)</Label>
            <Input value={form.prospection_agent_name} onChange={e => set("prospection_agent_name", e.target.value)} className="bg-muted/50" placeholder="Nome do responsável pela prospecção" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Data do 1º contato</Label>
              <Input type="date" value={form.first_contact_date} onChange={e => set("first_contact_date", e.target.value)} className="bg-muted/50" />
            </div>
            <div>
              <Label className="text-xs">Retorno do 1º contato</Label>
              <Input type="date" value={form.first_contact_return_date} onChange={e => set("first_contact_return_date", e.target.value)} className="bg-muted/50" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Como foi a conversa</Label>
            <Textarea value={form.conversation_notes} onChange={e => set("conversation_notes", e.target.value)} rows={3} className="bg-muted/50" placeholder="Detalhe como foi o contato/conversa com o cliente" />
          </div>
          <div>
            <Label className="text-xs">Observações</Label>
            <Textarea value={form.notes} onChange={e => set("notes", e.target.value)} rows={2} className="bg-muted/50" />
          </div>
          <OpportunityDocumentsUpload documents={form.documents} onChange={(docs) => set("documents", docs)} />
          {validationError && (
            <p className="text-xs text-destructive bg-destructive/10 border border-destructive/30 rounded-md px-3 py-2">
              {validationError}
            </p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : "Salvar"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}