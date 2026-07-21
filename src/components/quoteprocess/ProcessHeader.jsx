import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Hash, Download, FileHeart } from "lucide-react";
import { exportQuotePdf, exportQuoteClientPdf } from "@/lib/exportQuotePdf";
import { formatDateTimeBR as fmtDate } from "@/lib/dateFormat";

export default function ProcessHeader({ quote, proposals = [], onFinalize, onReopen, busy }) {
  const [exportingClientPdf, setExportingClientPdf] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [resellerName, setResellerName] = useState("");

  useEffect(() => {
    if (!quote?.reseller_id) { setResellerName(""); return; }
    base44.entities.Reseller.get(quote.reseller_id).then((r) => setResellerName(r?.name || "")).catch(() => setResellerName(""));
  }, [quote?.reseller_id]);

  if (!quote) return null;

  const handleClientPdf = async () => {
    setExportingClientPdf(true);
    await exportQuoteClientPdf(quote, proposals);
    setExportingClientPdf(false);
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    await exportQuotePdf(quote, proposals);
    setExportingPdf(false);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Hash className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-heading font-bold text-foreground">
            PROCESSO Nº {quote.process_number}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={quote.status} />
          <Button size="sm" variant="outline" disabled={exportingPdf} onClick={handleExportPdf} className="gap-1.5">
            <Download className="h-3.5 w-3.5" /> {exportingPdf ? "Gerando..." : "Exportar PDF"}
          </Button>
          <Button size="sm" disabled={exportingClientPdf} onClick={handleClientPdf} className="gap-1.5 bg-primary text-primary-foreground">
            <FileHeart className="h-3.5 w-3.5" /> {exportingClientPdf ? "Gerando..." : "PDF para o Segurado"}
          </Button>
          {quote.status === "cancelada" ? (
            <Button size="sm" variant="outline" disabled={busy} onClick={onReopen} className="gap-1.5">
              Reabrir Processo
            </Button>
          ) : (
            <Button size="sm" variant="destructive" disabled={busy} onClick={onFinalize} className="gap-1.5">
              Finalizar Processo
            </Button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
        <div><p className="text-muted-foreground">Vendedor</p><p className="font-medium text-foreground truncate">{quote.salesperson_name || quote.salesperson_email || "-"}</p></div>
        <div><p className="text-muted-foreground">Revenda/Canal</p><p className="font-medium text-foreground truncate">{resellerName || (quote.reseller_id ? "-" : "-")}</p></div>
        <div><p className="text-muted-foreground">Operador</p><p className="font-medium text-foreground truncate">{quote.operator_name || quote.operator_email || "-"}</p></div>
        <div><p className="text-muted-foreground">Prioridade</p><p className="font-medium text-foreground capitalize">{quote.priority || "-"}</p></div>
        <div><p className="text-muted-foreground">Criado em</p><p className="font-medium text-foreground">{fmtDate(quote.created_date)}</p></div>
        <div><p className="text-muted-foreground">Última atualização</p><p className="font-medium text-foreground">{fmtDate(quote.updated_date)}</p></div>
      </div>
    </div>
  );
}