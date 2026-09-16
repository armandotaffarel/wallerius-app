import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Eye, Download, FileCheck2, FileText } from "lucide-react";
import { formatDateTimeBR } from "@/lib/dateFormat";

// Card exibido na aba principal do processo: mostra a última apresentação
// finalizada (PDF gerado), visível tanto para o operador quanto para o
// vendedor — de modo que o PDF gerado em Apresentações fica disponível
// imediatamente na parte principal da cotação.
export default function CurrentPresentationCard({ quote }) {
  const [latest, setLatest] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!quote?.id) return;
    setLoading(true);
    try {
      const list = await base44.entities.QuotePresentation.filter(
        { quote_id: quote.id, status: "generated" },
        "-version",
        1
      );
      setLatest(list[0] || null);
    } catch (e) {
      setLatest(null);
    }
    setLoading(false);
  }, [quote?.id]);

  useEffect(() => { load(); }, [load]);

  if (loading || !latest || !latest.pdf_url) return null;

  return (
    <div className="bg-card border border-primary/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <FileCheck2 className="h-4.5 w-4.5 text-primary" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-semibold text-foreground">Apresentação Disponível</p>
            <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Versão {latest.version}</span>
          </div>
          <p className="text-xs text-muted-foreground truncate">
            {formatDateTimeBR(latest.created_date)}
            {latest.insurer ? ` • ${latest.insurer}` : ""}
            {latest.salesperson_name ? ` • ${latest.salesperson_name}` : ""}
          </p>
        </div>
      </div>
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
      {(latest.general_notes || latest.technical_notice) && (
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