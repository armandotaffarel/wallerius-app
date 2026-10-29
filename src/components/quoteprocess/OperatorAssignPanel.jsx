import { useState, useEffect } from "react";
import { Headset, Plus, Loader2, Hand } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { getUserDisplayName } from "@/lib/userDisplay";

// Painel "Operador Responsável" abaixo dos prepostos. Concentra em um único
// lugar todos os caminhos de atribuição do operador:
//   - "Atribuir a Mim": para qualquer operador (backoffice/master) pegar uma
//     cotação que esteja na fila (status 'aguardando_atribuicao' e sem
//     operador vinculado). Chama a ação robusta `assign_to_me` (concorrente-
//     safe), preservando o fluxo que antes existia no bloco "Aguardando
//     Atribuição" duplicado.
//   - "Definir Operador": para o master (ou o operador já atribuído) atribuir
//     a si mesmo, a outro operador ou devolver à fila. Chama `manual_assign`.
export default function OperatorAssignPanel({ quote, canEdit, onAssign, canTake, onTake }) {
  const [open, setOpen] = useState(false);
  const [operadores, setOperadores] = useState([]);
  const [choice, setChoice] = useState("self");
  const [selected, setSelected] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !canEdit) return;
    setChoice(quote.operator_email ? "other" : "self");
    setSelected("");
    // allSettled: operador comum não tem permissão de listar masters (403) e isso
    // antes derrubava a lista inteira, deixando o seletor de operador vazio.
    Promise.allSettled([
      base44.functions.invoke("listUsersByRole", { role: "backoffice" }).then((r) => r.data?.users || []),
      base44.functions.invoke("listUsersByRole", { role: "master" }).then((r) => r.data?.users || []),
    ]).then((res) => {
      const users = res.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
      setOperadores(users);
    });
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

  // Sem permissão de nenhuma das duas formas e sem operador já vinculado: nada
  // a exibir (painel inteiro fica invisível).
  const showTake = canTake && quote.status === "aguardando_atribuicao" && !quote.operator_email && onTake;
  if (!canEdit && !quote.operator_email && !showTake) return null;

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
      <div className="flex flex-wrap gap-2">
        {showTake && (
          <Button type="button" size="sm" onClick={onTake} className="bg-primary text-primary-foreground gap-1.5">
            <Hand className="h-3.5 w-3.5" /> Atribuir a Mim
          </Button>
        )}
        {canEdit && (
          <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Definir Operador
          </Button>
        )}
      </div>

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