import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { StickyNote } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// Anotação rápida em compromisso/tarefa — edita o campo `notes` da tarefa
// sem abrir o formulário completo. Usado na agenda e nos próximos encontros.
export default function CrmTaskAnotarDialog({ open, onOpenChange, task, onSaved }) {
  const { toast } = useToast();
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && task) setNotes(task.notes || "");
  }, [open, task]);

  if (!task) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.entities.Task.update(task.id, { notes });
      toast({ title: "Anotação salva" });
      onSaved?.(task.id, notes);
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Erro ao salvar", description: e?.message || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><StickyNote className="h-4 w-4 text-primary" /> Anotação do compromisso</DialogTitle>
          <DialogDescription>{task.title || "Compromisso"}{task.client_name ? ` — ${task.client_name}` : ""}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          <Label>Como foi o encontro / observações</Label>
          <Textarea rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Detalhe o encontro, acordos e próximos passos..." />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Salvando..." : "Salvar anotação"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}