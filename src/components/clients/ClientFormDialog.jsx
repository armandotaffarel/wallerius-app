import { useState, useEffect } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import ClientHistoryTab from "./ClientHistoryTab";

const emptyClient = {
  type: "PJ", name: "", cpf_cnpj: "", email: "", phone: "",
  city: "", state: "", address: "", economic_activity: "",
  notes: "", lead_status: "lead",
};

function ClientForm({ form, set, handleSubmit, saving, onCancel }) {
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Tipo</Label>
          <Select value={form.type} onValueChange={(v) => set("type", v)}>
            <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="PF">Pessoa Física</SelectItem>
              <SelectItem value="PJ">Pessoa Jurídica</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Status</Label>
          <Select value={form.lead_status} onValueChange={(v) => set("lead_status", v)}>
            <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="lead">Lead</SelectItem>
              <SelectItem value="prospect">Prospecto</SelectItem>
              <SelectItem value="negotiation">Negociação</SelectItem>
              <SelectItem value="client">Cliente</SelectItem>
              <SelectItem value="lost">Perdido</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      <div>
        <Label className="text-xs">Nome / Razão Social *</Label>
        <Input value={form.name} onChange={(e) => set("name", e.target.value)} required className="bg-muted/50" />
      </div>
      <div>
        <Label className="text-xs">CPF / CNPJ *</Label>
        <Input value={form.cpf_cnpj} onChange={(e) => set("cpf_cnpj", e.target.value)} required className="bg-muted/50" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">E-mail</Label>
          <Input value={form.email} onChange={(e) => set("email", e.target.value)} className="bg-muted/50" />
        </div>
        <div>
          <Label className="text-xs">Telefone</Label>
          <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} className="bg-muted/50" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Cidade</Label>
          <Input value={form.city} onChange={(e) => set("city", e.target.value)} className="bg-muted/50" />
        </div>
        <div>
          <Label className="text-xs">UF</Label>
          <Input value={form.state} onChange={(e) => set("state", e.target.value)} maxLength={2} className="bg-muted/50" />
        </div>
      </div>
      <div>
        <Label className="text-xs">Atividade Econômica</Label>
        <Input value={form.economic_activity} onChange={(e) => set("economic_activity", e.target.value)} className="bg-muted/50" />
      </div>
      <div>
        <Label className="text-xs">Observações</Label>
        <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3} className="bg-muted/50" />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
          {saving ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

export default function ClientFormDialog({ open, onOpenChange, client, onSave }) {
  const [form, setForm] = useState(emptyClient);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(client ? { ...emptyClient, ...client } : emptyClient);
  }, [client, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSave(form);
    setSaving(false);
    onOpenChange(false);
  };

  const set = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{client ? "Editar Cliente" : "Novo Cliente"}</DialogTitle>
        </DialogHeader>
        {client ? (
          <Tabs defaultValue="dados">
            <TabsList className="grid grid-cols-2 mb-2">
              <TabsTrigger value="dados">Dados</TabsTrigger>
              <TabsTrigger value="historico">Histórico</TabsTrigger>
            </TabsList>
            <TabsContent value="dados">
              <ClientForm form={form} set={set} handleSubmit={handleSubmit} saving={saving} onCancel={() => onOpenChange(false)} />
            </TabsContent>
            <TabsContent value="historico">
              <ClientHistoryTab clientId={client.id} />
            </TabsContent>
          </Tabs>
        ) : (
          <ClientForm form={form} set={set} handleSubmit={handleSubmit} saving={saving} onCancel={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}