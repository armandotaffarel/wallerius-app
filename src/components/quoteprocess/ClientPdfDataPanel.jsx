import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { base44 } from "@/api/base44Client";
import { FileHeart } from "lucide-react";
import ClientPdfListEditor from "./ClientPdfListEditor";
import ClientPdfItemsEditor from "./ClientPdfItemsEditor";

export default function ClientPdfDataPanel({ quote, canEdit, onSaved }) {
  const [coverages, setCoverages] = useState(quote.client_pdf_data?.coverages || []);
  const [assistances, setAssistances] = useState(quote.client_pdf_data?.assistances || []);
  const [items, setItems] = useState(quote.client_pdf_data?.items || []);
  const [notes, setNotes] = useState(quote.client_pdf_data?.notes || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const client_pdf_data = {
      coverages,
      assistances,
      items: items.filter((it) => it.description),
      notes,
    };
    await base44.entities.Quote.update(quote.id, { client_pdf_data });
    setSaving(false);
    onSaved?.();
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-5">
      <div className="flex items-center gap-2">
        <FileHeart className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-heading font-semibold">Dados do PDF para o Segurado</h3>
      </div>
      <p className="text-xs text-muted-foreground">
        Coberturas, assistências e itens segurados cadastrados aqui são carregados automaticamente no PDF gerado para o segurado.
      </p>

      <ClientPdfListEditor
        label="Coberturas"
        placeholder="Ex: Incêndio, roubo e furto"
        items={coverages}
        setItems={setCoverages}
      />
      <ClientPdfListEditor
        label="Assistências"
        placeholder="Ex: Assistência 24h"
        items={assistances}
        setItems={setAssistances}
      />
      <ClientPdfItemsEditor items={items} setItems={setItems} />
      <div>
        <p className="text-xs font-medium text-muted-foreground mb-1">Observações</p>
        <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observações adicionais para o segurado" disabled={!canEdit} />
      </div>

      {canEdit && (
        <Button disabled={saving} onClick={handleSave} className="bg-primary text-primary-foreground">
          {saving ? "Salvando..." : "Salvar Dados do PDF"}
        </Button>
      )}
    </div>
  );
}