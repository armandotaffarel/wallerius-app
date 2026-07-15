import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import { Settings2 } from "lucide-react";
import ClientPdfItemsEditor from "./ClientPdfItemsEditor";

const toLines = (arr) => (arr || []).join("\n");
const fromLines = (str) => str.split("\n").map((s) => s.trim()).filter(Boolean);

export default function ClientPdfDataDialog({ quote, canEdit, onSaved }) {
  const [open, setOpen] = useState(false);
  const [coverages, setCoverages] = useState(toLines(quote.client_pdf_data?.coverages));
  const [assistances, setAssistances] = useState(toLines(quote.client_pdf_data?.assistances));
  const [items, setItems] = useState(quote.client_pdf_data?.items?.length ? quote.client_pdf_data.items : []);
  const [notes, setNotes] = useState(quote.client_pdf_data?.notes || "");
  const [saving, setSaving] = useState(false);

  if (!canEdit) return null;

  const handleSave = async () => {
    setSaving(true);
    const client_pdf_data = {
      coverages: fromLines(coverages),
      assistances: fromLines(assistances),
      items: items.filter((it) => it.description),
      notes,
    };
    await base44.entities.Quote.update(quote.id, { client_pdf_data });
    setSaving(false);
    setOpen(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-1.5">
          <Settings2 className="h-3.5 w-3.5" /> Editar Dados do PDF
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto kanban-scrollbar">
        <DialogHeader>
          <DialogTitle>Dados do PDF para o Segurado</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Coberturas (uma por linha)</p>
            <Textarea rows={4} value={coverages} onChange={(e) => setCoverages(e.target.value)} placeholder="Ex: Incêndio, roubo e furto&#10;Danos a terceiros" />
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Assistências (uma por linha)</p>
            <Textarea rows={3} value={assistances} onChange={(e) => setAssistances(e.target.value)} placeholder="Ex: Assistência 24h&#10;Carro reserva" />
          </div>
          <ClientPdfItemsEditor items={items} setItems={setItems} />
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1">Observações</p>
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observações adicionais para o segurado" />
          </div>
        </div>
        <DialogFooter>
          <Button disabled={saving} onClick={handleSave} className="bg-primary text-primary-foreground">
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}