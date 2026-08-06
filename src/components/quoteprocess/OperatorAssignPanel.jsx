import { useState, useEffect } from "react";
import { Headset, Plus, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { getUserDisplayName } from "@/lib/userDisplay";

// Painel "Definir Operador" abaixo dos prepostos. Permite ao master (ou ao
// operador já atribuído) designar/transferir o responsável pela cotação.
export default function OperatorAssignPanel({ quote, canEdit, onAssign }) {
  const [open, setOpen] = useState(false);
  const [operadores, setOperadores] = useState([]);
  const [choice, setChoice] = useState("self");
  const [selected, setSelected] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !canEdit) return;
    setChoice(quote.operator_email ? "other" : "self");
    setSelected("");
    Promise.all([
      base44.functions.invoke("listUsersByRole", { role: "backoffice" }).then((r) => r.data?.users || []),
      base44.functions.invoke("listUsersByRole", { role: "master" }).then((r) => r.data?.users || []),
    ]).then(([a, b]) => setOperadores([...a, ...b]));
  }, [open, canEdit, quote.operator_email, quote.id]);

  const handleSubmit = async () => {
    if (choice === "other" && !selected) return;
    const op = operadores.find((o) => o.email === selected);
    let email, name;
    if (choice === "fila") { email = ""; name = ""; }
    else if (choice === "self") { email = ""; name = "self"; } // marcador: pai preenche com usuário atual
    else { email = selected; name = op ? getUserDisplayName(op) : ""; }
    setSaving(true);
    await onAssign(
      choice === "self" ? { operator_email: "self" } : { operator_email: email, operator_name: name }
    );
    setSaving(false);
    setOpen(false);
  };

  if (!canEdit && !quote.operator_email) return null;

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Headset className="h-4 w-4 text-primary" />
          <p className="text-xs text-muted-foreground">Operador Responsável</p>
        </div>
        <span className="text-sm font-medium text-foreground truncate">
          {quote.operator_name || quote.operator_email || <span className="text-muted-foreground italic">Na fila de atribuição</span>}
        </span>
      </div>
      {canEdit && (
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Definir Operador
        </Button>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Definir Operador Responsável</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {[
                { v: "self", l: "Assumir eu" },
                { v: "other", l: "Outro operador" },
                { v: "fila", l: "Deixar na fila" },
              ].map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => setChoice(opt.v)}
                  className={cn(
                    "text-xs font-medium rounded-md py-1.5 border transition-colors",
                    choice === opt.v ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  {opt.l}
                </button>
              ))}
            </div>
            {choice === "other" && (
              <Select value={selected} onValueChange={setSelected}>
                <SelectTrigger className="bg-muted/50 h-8 text-xs"><SelectValue placeholder="Selecionar operador..." /></SelectTrigger>
                <SelectContent>
                  {operadores.map((o) => <SelectItem key={o.id} value={o.email}>{getUserDisplayName(o)}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button disabled={saving || (choice === "other" && !selected)} onClick={handleSubmit} className="bg-primary text-primary-foreground gap-1.5">
              {saving ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Salvando…</> : "Confirmar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}