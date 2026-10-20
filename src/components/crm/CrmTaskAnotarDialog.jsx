import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StickyNote, Plus, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// Anotação rápida em compromisso/tarefa — edita o campo `notes` da tarefa
// em tópicos (uma linha por tópico). Usado na agenda e nos próximos encontros.
export default function CrmTaskAnotarDialog({ open, onOpenChange, task, onSaved }) {
  const { toast } = useToast();
  const [topics, setTopics] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && task) {
      const raw = (task.notes || "").trim();
      setTopics(raw ? raw.split(/\r?\n/).map((t) => t.replace(/^\s*[-•]\s*/, "").trim()).filter((t) => t !== "") : [""]);
    }
  }, [open, task]);

  if (!task) return null;

  const updateTopic = (i, value) => setTopics((prev) => prev.map((t, idx) => (idx === i ? value : t)));
  const addTopic = () => setTopics((prev) => [...prev, ""]);
  const removeTopic = (i) => setTopics((prev) => (prev.length <= 1 ? [""] : prev.filter((_, idx) => idx !== i)));

  const handleSave = async () => {
    const cleaned = topics.map((t) => t.trim()).filter((t) => t !== "");
    const notes = cleaned.join("\n");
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
        <div className="space-y-3 py-2">
          <Label>Como foi o encontro / observações</Label>
          <div className="space-y-2">
            {topics.map((t, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                <Input value={t} onChange={(e) => updateTopic(i, e.target.value)} placeholder="Novo tópico de observação..." className="flex-1" onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTopic(); } }} />
                <button type="button" onClick={() => removeTopic(i)} className="inline-flex items-center justify-center h-7 w-7 rounded-md border border-border text-muted-foreground hover:bg-muted/40 shrink-0" title="Remover tópico">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={addTopic} className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline">
            <Plus className="h-4 w-4" /> Adicionar tópico
          </button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Salvando..." : "Salvar anotação"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}