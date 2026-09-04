import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

export default function AlertaFormDialog({ open, onOpenChange, vendedores, user, onCreated }) {
  const [selected, setSelected] = useState([]);
  const [priority, setPriority] = useState("atencao");
  const [category, setCategory] = useState("operacional");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (open) {
      setSelected([]);
      setPriority("atencao");
      setCategory("operacional");
      setMessage("");
    }
  }, [open]);

  const toggleVendedor = (email) => {
    setSelected(prev => prev.includes(email) ? prev.filter(e => e !== email) : [...prev, email]);
  };

  const selectAll = () => {
    if (selected.length === vendedores.length) setSelected([]);
    else setSelected(vendedores.map(v => v.email));
  };

  const submit = async () => {
    if (selected.length === 0 || !message.trim()) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const alerts = selected.map(email => {
        const v = vendedores.find(x => x.email === email);
        return {
          rule_type: "manual_master",
          rule_label: message.trim().slice(0, 120),
          message: message.trim(),
          priority,
          category,
          vendedor_email: email,
          vendedor_name: v?.nickname || v?.full_name || "",
          status: "aberto",
          raised_at: now,
          is_manual: true,
          created_by_email: user?.email,
          created_by_name: user?.full_name || "",
          context_label: "Alerta do Gestor",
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