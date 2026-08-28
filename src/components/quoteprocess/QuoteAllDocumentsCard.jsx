import { FileText, Paperclip } from "lucide-react";

// Agrega todos os anexos vinculados ao processo: cadastro (documents +
// details.documents), fechamento (closing_documents + closed_documents) e
// eventual transmissão já propagada. É a fonte única de verdade para que o
// usuário veja todos os PDFs/mídias anexados na tela principal do processo,
// sem precisar abrir "Editar Fechamento" para enxergar os anexos do fechamento.
function extract(doc, fallbackCategory) {
  if (typeof doc === "string") {
    const name = doc.split("/").pop() || "Documento";
    return { url: doc, name, category: fallbackCategory };
  }
  if (doc && typeof doc === "object" && doc.url) {
    return { url: doc.url, name: doc.name || String(doc.url).split("/").pop() || "Documento", category: fallbackCategory };
  }
  return null;
}

export default function QuoteAllDocumentsCard({ quote }) {
  if (!quote) return null;
  const seen = new Set();
  const all = [];
  const push = (doc, category) => {
    const e = extract(doc, category);
    if (e && !seen.has(e.url)) { seen.add(e.url); all.push(e); }
  };
  // Cadastro: detalhes.documents (objetos) tem a fonte original; quote.documents
  // (urls) é o agregado top-level — agregar ambos garante cobrir ambos formatos.
  (quote.documents || []).forEach((d) => push(d, "Cadastro"));
  (quote.details?.documents || []).forEach((d) => push(d, "Cadastro"));
  (quote.closing_documents || []).forEach((d) => push(d, "Fechamento"));
  (quote.closed_documents || []).forEach((d) => push(d, "Fechamento"));
  if (all.length === 0) return null;

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <h3 className="text-sm font-heading font-semibold flex items-center gap-2">
        <Paperclip className="h-4 w-4 text-muted-foreground" />
        Documentos do Processo
        <span className="text-xs font-normal text-muted-foreground">({all.length})</span>
      </h3>
      <div className="grid sm:grid-cols-2 gap-2">
        {all.map((d, i) => (
          <a
            key={i}
            href={d.url}
            target="_blank"
            rel="noreferrer"
            title={d.name}
            className="flex items-center gap-2 text-xs text-primary hover:underline bg-muted/30 rounded-lg px-3 py-2 border border-border/50"
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate flex-1">{d.name}</span>
            <span className="text-[10px] uppercase tracking-wide text-muted-foreground shrink-0">{d.category}</span>
          </a>
        ))}
      </div>
    </div>
  );
}