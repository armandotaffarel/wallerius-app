import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Award, Save } from "lucide-react";

const RAMOS = [
  "Rural",
  "Equipamentos Agrícolas",
  "Pivô de Irrigação",
  "Frota",
  "Patrimonial",
  "Vida em Grupo",
  "Riscos Corporativos",
  "Auto",
  "Responsabilidade Civil"
];

export default function SuccessCaseFormDialog({ open, onClose, onSave }) {
  const [ramo, setRamo] = useState("");
  const [objection, setObjection] = useState("");
  const [alternativeUsed, setAlternativeUsed] = useState("");
  const [whatWorked, setWhatWorked] = useState("");
  const [contextSummary, setContextSummary] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setRamo("");
      setObjection("");
      setAlternativeUsed("");
      setWhatWorked("");
      setContextSummary("");
      setSaving(false);
    }
  }, [open]);

  const canSave = !!ramo && !!alternativeUsed.trim() && !!whatWorked.trim();

  const handleSave = async () => {
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await onSave({
        ramo,
        objection: objection.trim(),
        alternative_used: alternativeUsed.trim(),
        what_worked: whatWorked.trim(),
        context_summary: contextSummary.trim()
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-primary" />
            <DialogTitle>Registrar venda fechada com a ajuda do Coach</DialogTitle>
          </div>
          <DialogDescription>
            Conte o caso sem dados sensíveis do cliente (sem nomes, CPF/CNPJ). Esses casos
            alimentam o embasamento das respostas para todos os vendedores da Wallerius.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <Label>Ramo *</Label>
            <Select value={ramo} onValueChange={setRamo}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione o ramo" />
              </SelectTrigger>
              <SelectContent>
                {RAMOS.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Objeção inicial do cliente</Label>
            <Input
              value={objection}
              onChange={(e) => setObjection(e.target.value)}
              placeholder="Ex.: 'Está caro' / 'Já tenho corretor' / 'Vou pensar'"
            />
          </div>

          <div className="space-y-1.5">
            <Label>Qual alternativa de condução funcionou? *</Label>
            <Input
              value={alternativeUsed}
              onChange={(e) => setAlternativeUsed(e.target.value)}
              placeholder="Ex.: Acolhimento + ancoragem futuro / Reenquadramento despesa-investimento"
            />
          </div>

          <div className="space-y-1.5">
            <Label>O que de fato convenceu o cliente? *</Label>
            <Textarea
              value={whatWorked}
              onChange={(e) => setWhatWorked(e.target.value)}
              placeholder="A fala, o momento, o insight — o que realmente virou a chave do fechamento."
              rows={4}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Contexto (opcional)</Label>
            <Textarea
              value={contextSummary}
              onChange={(e) => setContextSummary(e.target.value)}
              placeholder="Resumo breve, SEM nome ou documentos do cliente."
              rows={2}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={!canSave || saving}>
            <Save className="h-3.5 w-3.5" />
            {saving ? "Salvando..." : "Salvar caso"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}