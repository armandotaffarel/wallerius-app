import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

// Popup exibido ao arrastar um processo para o painel "Demandas da SEMANA".
// Permite definir/ajustar o prazo de resolução (prazo_resolucao) do processo.
export default function DemandRescheduleDialog({ open, payload, onClose, onConfirm }) {
  const [date, setDate] = useState("");

  useEffect(() => {
    if (payload?.date) setDate(payload.date);
  }, [payload]);

  const save = () => {
    if (!date) return;
    onConfirm(payload.id, date);
  };

  if (!payload) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Definir prazo de resolução</DialogTitle>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>Processo</Label>
          <p className="text-sm font-medium leading-snug">
            {payload.clientName || "—"}
            <span className="block font-mono text-xs text-muted-foreground">{payload.processNumber}</span>
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dmd-date">Data da demanda</Label>
          <Input id="dmd-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <p className="text-[11px] text-muted-foreground">
            Arrastar para a semana define um novo prazo de resolução para o processo.
          </p>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button onClick={save} disabled={!date}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}