import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const NEXT_STEPS = [
  { id: "nova_reuniao", label: "Agendar nova reunião" },
  { id: "aguardando_retorno_cliente", label: "Aguardando retorno do cliente" },
  { id: "sem_novo_contato", label: "Sem novo contato necessário" },
  { id: "outro", label: "Outro" },
];

export default function TaskCompletionDialog({ open, onOpenChange, onConfirm }) {
  const [nextStep, setNextStep] = useState("nova_reuniao");
  const [nextStepDate, setNextStepDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const reset = () => { setNextStep("nova_reuniao"); setNextStepDate(""); setNotes(""); };

  const handleClose = (v) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const handleConfirm = async () => {
    setSaving(true);
    await onConfirm({ next_step: nextStep, next_step_date: nextStep === "nova_reuniao" ? nextStepDate : "", next_step_notes: notes });
    setSaving(false);
    reset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Compromisso Realizado</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Qual o próximo passo?</Label>
            <Select value={nextStep} onValueChange={setNextStep}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {NEXT_STEPS.map(s => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {nextStep === "nova_reuniao" && (
            <div>
              <Label>Data da nova reunião</Label>
              <Input type="date" value={nextStepDate} onChange={e => setNextStepDate(e.target.value)} />
            </div>
          )}
          <div>
            <Label>Observações (opcional)</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={3} placeholder="Detalhes sobre o próximo passo..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>Cancelar</Button>
          <Button onClick={handleConfirm} disabled={saving} className="bg-primary text-primary-foreground">
            {saving ? "Salvando..." : "Confirmar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}