import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import StatusBadge from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Hash, Download, FileHeart, Pencil } from "lucide-react";
import { exportQuotePdf, exportQuoteClientPdf } from "@/lib/exportQuotePdf";
import { formatDateTimeBR as fmtDate } from "@/lib/dateFormat";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getUserDisplayName } from "@/lib/userDisplay";

export default function ProcessHeader({ quote, proposals = [], onFinalize, onReopen, busy, canReassignSalesperson, onReassignSalesperson }) {
  const [exportingClientPdf, setExportingClientPdf] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [resellerName, setResellerName] = useState("");
  const [editingSalesperson, setEditingSalesperson] = useState(false);
  const [vendedores, setVendedores] = useState([]);

  useEffect(() => {
    if (!quote?.reseller_id) { setResellerName(""); return; }
    base44.entities.Reseller.get(quote.reseller_id).then((r) => setResellerName(r?.name || "")).catch(() => setResellerName(""));
  }, [quote?.reseller_id]);

  useEffect(() => {
    if (!editingSalesperson) return;
    base44.functions.invoke("listUsersByRole", { role: "vendedor" }).then((res) => setVendedores(res.data?.users || []));
  }, [editingSalesperson]);

  const handleSalespersonChange = (email) => {
    const v = vendedores.find((u) => u.email === email);
    onReassignSalesperson(email, v ? getUserDisplayName(v) : email);
    setEditingSalesperson(false);
  };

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
        <div>
          <p className="text-muted-foreground">Vendedor</p>
          {editingSalesperson ? (
            <Select onValueChange={handleSalespersonChange}>
              <SelectTrigger className="h-7 text-xs bg-muted/50"><SelectValue placeholder="Selecione..." /></SelectTrigger>
              <SelectContent>
                {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <div className="flex items-center gap-1">
              <p className="font-medium text-foreground truncate">{quote.salesperson_name || quote.salesperson_email || "-"}</p>
              {canReassignSalesperson && (
                <button onClick={() => setEditingSalesperson(true)} className="text-muted-foreground hover:text-primary shrink-0">
                  <Pencil className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
        </div>
        <div><p className="text-muted-foreground">Revenda/Canal</p><p className="font-medium text-foreground truncate">{resellerName || (quote.reseller_id ? "-" : "-")}</p></div>
        <div><p className="text-muted-foreground">Operador</p><p className="font-medium text-foreground truncate">{quote.operator_name || quote.operator_email || "-"}</p></div>
        <div><p className="text-muted-foreground">Prioridade</p><p className="font-medium text-foreground capitalize">{quote.priority || "-"}</p></div>
        <div><p className="text-muted-foreground">Criado em</p><p className="font-medium text-foreground">{fmtDate(quote.created_date)}</p></div>
        <div><p className="text-muted-foreground">Última atualização</p><p className="font-medium text-foreground">{fmtDate(quote.updated_date)}</p></div>
      </div>
    </div>
  );
}