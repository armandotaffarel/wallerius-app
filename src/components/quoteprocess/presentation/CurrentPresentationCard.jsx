import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Eye, Download, FileCheck2, FileText, StickyNote } from "lucide-react";
import { formatDateTimeBR } from "@/lib/dateFormat";

// Card exibido na aba principal do processo: mostra a última apresentação
// finalizada (PDF gerado) e/ou suas observações, visível tanto para o
// operador/master quanto para o vendedor — de modo que o PDF e as
// observações gerados em Apresentações ficam disponíveis imediatamente na
// parte principal da cotação, mesmo antes da geração do PDF.
export default function CurrentPresentationCard({ quote }) {
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!quote?.id) return;
    setLoading(true);
    try {
      // Prefere a última apresentação finalizada (com PDF); se não houver,
      // carrega a última versão de qualquer status para exibir as observações.
      let list = await base44.entities.QuotePresentation.filter(
        { quote_id: quote.id, status: "generated" },
        "-version",
        1
      );
      if (!list.length) {
        list = await base44.entities.QuotePresentation.filter(
          { quote_id: quote.id },
          "-version",
          1
        );
      }
      setLatest(list[0] || null);
    } catch (e) {
      setLatest(null);
    }
    setLoading(false);
  }, [quote?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading || !latest) return null;
  const hasNotes = latest.general_notes || latest.technical_notice;
  if (!latest.pdf_url && !hasNotes) return null;
  const hasPdf = !!latest.pdf_url;

  return (
    <div className="bg-card border border-primary/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          {hasPdf ? <FileCheck2 className="h-4.5 w-4.5 text-primary" /> : <StickyNote className="h-4.5 w-4.5 text-primary" />}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-semibold text-foreground">{hasPdf ? "Apresentação Disponível" : "Observações da Apresentação"}</p>
            <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Versão {latest.version}</span>
            {!hasPdf && (
              <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full font-medium">{latest.status === "draft" ? "Rascunho" : latest.status}</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground truncate">
            {formatDateTimeBR(latest.created_date)}
            {latest.insurer ? ` • ${latest.insurer}` : ""}
            {latest.salesperson_name ? ` • ${latest.salesperson_name}` : ""}
          </p>
        </div>
      </div>
      {hasPdf && (
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={() => window.open(latest.pdf_url, "_blank")} className="h-8 gap-1.5 text-xs">
            <Eye className="h-3.5 w-3.5" /> Ver PDF
          </Button>
          <a href={latest.pdf_url} download target="_blank" rel="noreferrer">
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
              <Download className="h-3.5 w-3.5" /> Baixar
            </Button>
          </a>
        </div>
      )}
      {hasNotes && (
        <div className="w-full mt-1 pt-3 border-t border-border/60 space-y-2">
          {latest.general_notes && (
            <div>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Observações</p>
              <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">{latest.general_notes}</p>
            </div>
          )}
          {latest.technical_notice && (
            <div>
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">Aviso Técnico</p>
              <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">{latest.technical_notice}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}