import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

// Modal "Mover processo": define destino (Hoje / Esta semana), nova data,
// horário, próxima ação e opção de notificar o responsável.
export default function DemandRescheduleDialog({ open, payload, onClose, onConfirm }) {
  const [target, setTarget] = useState("hoje");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [nextAction, setNextAction] = useState("");
  const [notify, setNotify] = useState(true);

  useEffect(() => {
    if (payload?.date) {
      setDate(payload.date);
      setTarget(payload.target === "semana" ? "semana" : "hoje");
      setNextAction(payload.nextAction || "");
      setNotify(true);
    }
  }, [payload]);

  const save = () => {
    if (!date) return;
    onConfirm?.(payload.id, { target, date, time, nextAction: nextAction.trim(), notify });
  };

  if (!payload) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Mover processo</DialogTitle>
          <p className="text-sm font-medium -mt-1">{payload.clientName || "—"}</p>
        </DialogHeader>

        <div className="space-y-4">
          {/* Toggle Hoje / Esta semana */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { key: "hoje", label: "Hoje" },
              { key: "semana", label: "Esta semana" },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTarget(opt.key)}
                className={`h-9 rounded-md text-sm font-medium border transition-colors ${
                  target === opt.key
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-transparent text-foreground border-input hover:bg-accent"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="mv-date">Nova data</Label>
              <Input id="mv-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="mv-time">Horário</Label>
              <Input id="mv-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="mv-action">Próxima ação</Label>
            <Textarea
              id="mv-action"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              placeholder="Descreva a próxima ação..."
              rows={3}
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none">
            <Checkbox checked={notify} onCheckedChange={(v) => setNotify(!!v)} />
            <span className="text-sm">Notificar responsável</span>
          </label>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} disabled={!date}>
            Mover para {target === "semana" ? "a semana" : "hoje"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}