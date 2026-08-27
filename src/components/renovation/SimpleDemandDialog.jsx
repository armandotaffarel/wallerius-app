import { useState } from "react";
import { Loader2, CalendarPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";

// Criação simplificada de demanda (Renovação empresarial).
// Apenas: Título, Informações para anotar, Data para retorno e opção de criar lembrete no Google Agenda.
export default function SimpleDemandDialog({ open, onClose, onCreated, initialEtapa = "negociacao" }) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [reminderTime, setReminderTime] = useState("");
  const [createReminder, setCreateReminder] = useState(false);

  const reset = () => {
    setTitle(""); setNotes(""); setReturnDate(""); setReminderTime(""); setCreateReminder(false);
  };

  const handleClose = () => { reset(); onClose(); };

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast({ title: "Informe o título", variant: "destructive" });
      return;
    }
    if (!returnDate) {
      toast({ title: "Informe a data para retorno", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      // 1) Cria a Renovação com dados mínimos
      const res = await base44.functions.invoke("renovationAction", {
        action: "create",
        client_name: title.trim(),
        notes: notes.trim(),
        due_date: returnDate,
        prazo_resolucao: returnDate,
        next_action: notes.trim(),
        next_action_date: returnDate,
        etapa: initialEtapa,
        status_geral: "ativo",
      });
      const ren = res?.data?.renovation || res?.renovation;

      // 2) Lembrete no Google Agenda (opcional)
      if (createReminder) {
        try {
          const r = await base44.functions.invoke("renovationCalendarReminder", {
            title: title.trim(),
            date: returnDate,
            time: reminderTime || "",
            description: notes.trim() || "Lembrete de demanda Wallerius",
          });
          const d = r?.data || {};
          if (d.error === "not_connected") {
            toast({ title: "Demanda criada", description: "Conecte o Google Calendar para agendar lembretes (botão Agendar no card)." });
          } else {
            toast({ title: "Demanda criada e lembrete agendado", description: reminderTime ? `${returnDate} às ${reminderTime}` : returnDate });
          }
        } catch (_e) {
          toast({ title: "Demanda criada", description: "Não foi possível agendar o lembrete agora — use o botão Agendar no card." });
        }
      } else {
        toast({ title: "Demanda criada", description: `Processo ${ren?.process_number || ""} criado.` });
      }

      reset();
      onCreated?.(ren);
      onClose();
    } catch (e) {
      toast({ title: "Erro ao criar demanda", description: e?.message || "Falha.", variant: "destructive" });
    }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova demanda</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="sd-title">Título *</Label>
            <Input id="sd-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Cliente / assunto" autoFocus />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sd-notes">Informações para anotar</Label>
            <textarea
              id="sd-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              placeholder="O que precisa ser feito / observações"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sd-date">Data para retorno *</Label>
            <Input id="sd-date" type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
          </div>

          <div className="rounded-lg border border-border p-3 space-y-2.5">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <Checkbox checked={createReminder} onCheckedChange={(v) => setCreateReminder(!!v)} />
              <span className="text-sm font-medium inline-flex items-center gap-1.5">
                <CalendarPlus className="h-4 w-4 text-primary" /> Criar lembrete no Google Agenda
              </span>
            </label>
            {createReminder && (
              <div className="pl-6 space-y-1.5">
                <Label htmlFor="sd-time" className="text-xs text-muted-foreground">Horário (opcional)</Label>
                <Input id="sd-time" type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} className="h-8 w-32" />
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" size="sm" onClick={handleClose}>Cancelar</Button>
          <Button onClick={handleSubmit} disabled={loading} size="sm" className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Criar demanda
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}