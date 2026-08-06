import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { getUserDisplayName } from "@/lib/userDisplay";
import { Loader2 } from "lucide-react";

// Formulário de criação de nova cotação integrado à visualização Kanban.
// Mantém consistência com o fluxo de vendas (quoteProcessAction "create"),
// mas coleta o ramo (e vendedor, para operadores) antes de abrir o processo.
export default function NewQuoteKanbanDialog({ open, onOpenChange, onCreated, isOperator }) {
  const [ramos, setRamos] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [form, setForm] = useState({ type: "", client_name: "", salesperson_email: "", self_operator: true });
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({ type: "", client_name: "", salesperson_email: "", self_operator: true });
    setLoading(true);
    Promise.allSettled([
      base44.entities.InsuranceLine.filter({ active: true }).then((r) => setRamos(r || [])),
      isOperator
        ? base44.functions.invoke("listUsersByRole", { role: "vendedor" }).then((res) => setVendedores(res.data?.users || []))
        : Promise.resolve(),
    ]).finally(() => setLoading(false));
  }, [open, isOperator]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    if (!form.type) return;
    setCreating(true);
    const selected = vendedores.find((v) => v.email === form.salesperson_email);
    await onCreated({
      type: form.type,
      client_name: form.client_name?.trim() || undefined,
      ...(isOperator && selected ? { salesperson_email: selected.email, salesperson_name: getUserDisplayName(selected), self_operator: form.self_operator } : {}),
    });
    setCreating(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nova Cotação</DialogTitle>
        </DialogHeader>
        {loading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground gap-2 text-xs"><Loader2 className="h-4 w-4 animate-spin" /> Carregando…</div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Ramo *</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v)}>
                <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Selecione o ramo..." /></SelectTrigger>
                <SelectContent>
                  {ramos.map((r) => <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>)}
                  <SelectItem value="A definir">A definir</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Cliente (opcional)</Label>
              <Input value={form.client_name} onChange={(e) => set("client_name", e.target.value)} placeholder="Nome do cliente" className="bg-muted/50" />
            </div>
            {isOperator && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Vendedor responsável</Label>
                  <Select value={form.salesperson_email} onValueChange={(v) => set("salesperson_email", v)}>
                    <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Vendedor (opcional)" /></SelectTrigger>
                    <SelectContent>
                      {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <label className="flex items-center gap-2 text-xs text-foreground">
                  <input type="checkbox" checked={form.self_operator} onChange={(e) => set("self_operator", e.target.checked)} />
                  Assumir este processo como operador responsável
                </label>
              </>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={!form.type || creating} onClick={handleSubmit} className="bg-primary text-primary-foreground gap-1.5">
            {creating ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Criando…</> : "Criar e Abrir"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}