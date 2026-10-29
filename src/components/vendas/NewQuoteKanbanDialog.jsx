import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { getUserDisplayName } from "@/lib/userDisplay";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

// Formulário de criação de nova cotação integrado à visualização Kanban.
// Mantém consistência com o fluxo de vendas (quoteProcessAction "create"),
// mas coleta o ramo (e vendedor, para operadores) antes de abrir o processo.
export default function NewQuoteKanbanDialog({ open, onOpenChange, onCreated, isOperator }) {
  const [ramos, setRamos] = useState([]);
  const [vendedores, setVendedores] = useState([]);
  const [operadores, setOperadores] = useState([]);
  const [form, setForm] = useState({ type: "", client_name: "", salesperson_email: "", operator_choice: "self", operator_email: "", is_endosso: false });
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({ type: "", client_name: "", salesperson_email: "", operator_choice: "self", operator_email: "", is_endosso: false });
    setError("");
    setLoading(true);
    Promise.allSettled([
      base44.entities.InsuranceLine.filter({ active: true }).then((r) => setRamos(r || [])),
      isOperator
        ? Promise.all([
            base44.functions.invoke("listUsersByRole", { role: "vendedor" }).then((res) => setVendedores(res.data?.users || [])),
            base44.functions.invoke("listUsersByRole", { role: "backoffice" }).then((res) => setOperadores(res.data?.users || [])),
            base44.functions.invoke("listUsersByRole", { role: "master" }).then((res) => setOperadores((prev) => [...prev, ...(res.data?.users || [])])),
          ])
        : Promise.resolve(),
    ]).finally(() => setLoading(false));
  }, [open, isOperator]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async () => {
    if (!form.type || creating) return;
    setError("");
    setCreating(true);
    try {
      const selected = vendedores.find((v) => v.email === form.salesperson_email);
      const selectedOp = operadores.find((o) => o.email === form.operator_email);
      const result = await onCreated({
        type: form.type,
        client_name: form.client_name?.trim() || undefined,
        is_endosso: form.is_endosso,
        ...(isOperator && selected ? { salesperson_email: selected.email, salesperson_name: getUserDisplayName(selected), self_operator: form.self_operator } : {}),
        ...(isOperator && form.operator_choice === "self" ? { self_operator: true } : {}),
        ...(isOperator && form.operator_choice === "other" && selectedOp ? { operator_email: selectedOp.email, operator_name: getUserDisplayName(selectedOp) } : {}),
      });
      if (result && result.ok === false) setError(result.message);
    } finally {
      // Sem o finally, uma recusa deixava o botão preso em "Criando…" e a criação
      // ficava bloqueada até recarregar a página.
      setCreating(false);
    }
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
            <label className="flex items-center gap-2.5 rounded-lg border border-border/70 bg-muted/20 px-3 py-2.5 cursor-pointer hover:bg-muted/40 transition-colors">
              <input
                type="checkbox"
                checked={form.is_endosso}
                onChange={(e) => set("is_endosso", e.target.checked)}
                className="h-4 w-4 rounded border-border accent-primary"
              />
              <span className="text-xs font-medium">
                Endosso
                <span className="block text-[11px] font-normal text-muted-foreground">Alteração de apólice vigente do mesmo cliente. Permite criar mesmo com outro processo em aberto.</span>
              </span>
            </label>
            {isOperator && (
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Vendedor responsável (opcional)</Label>
                <Select value={form.salesperson_email} onValueChange={(v) => set("salesperson_email", v)}>
                  <SelectTrigger className="bg-muted/50"><SelectValue placeholder="Vendedor (opcional)" /></SelectTrigger>
                  <SelectContent>
                    {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            )}
            {isOperator && (
              <div className="space-y-2 rounded-lg border border-border/70 p-3 bg-muted/20">
                <Label className="text-xs font-medium">Operador responsável</Label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { v: "self", l: "Assumir eu" },
                    { v: "other", l: "Outro operador" },
                    { v: "fila", l: "Apenas fila" },
                  ].map((opt) => (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() => set("operator_choice", opt.v)}
                      className={cn(
                        "text-xs font-medium rounded-md py-1.5 border transition-colors",
                        form.operator_choice === opt.v ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:text-foreground"
                      )}
                    >
                      {opt.l}
                    </button>
                  ))}
                </div>
                {form.operator_choice === "other" && (
                  <Select value={form.operator_email} onValueChange={(v) => set("operator_email", v)}>
                    <SelectTrigger className="bg-muted/50 h-8 text-xs"><SelectValue placeholder="Selecionar operador..." /></SelectTrigger>
                    <SelectContent>
                      {operadores.map((o) => <SelectItem key={o.id} value={o.email}>{getUserDisplayName(o)}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )}
              </div>
            )}
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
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