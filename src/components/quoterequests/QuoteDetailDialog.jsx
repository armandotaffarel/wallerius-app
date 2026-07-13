import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import StatusBadge from "../shared/StatusBadge";
import { FileText } from "lucide-react";

const paymentLabel = (v) => ({ cartao: "Cartão", boleto: "Boleto", debito: "Débito em Conta Corrente" }[v] || v || "-");

const fmt = (v) => v ? `R$ ${Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-";

export default function QuoteDetailDialog({ open, onOpenChange, quote }) {
  if (!quote) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading flex items-center gap-2">
            Detalhes da Cotação — {quote.client_name}
            <StatusBadge status={quote.status} />
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="bg-muted/30 border border-border rounded-lg p-3 space-y-1 text-xs">
            <p><span className="text-muted-foreground">Vendedor: </span><span className="text-foreground font-medium">{quote.salesperson_email || "-"}</span></p>
            <p><span className="text-muted-foreground">Ramo: </span><span className="text-foreground font-medium">{quote.closed_type || quote.type}</span></p>
            <p><span className="text-muted-foreground">Seguradora: </span><span className="text-foreground font-medium">{quote.closed_insurer || quote.insurer || "-"}</span></p>
          </div>

          <div>
            <p className="text-xs font-semibold text-foreground mb-2">Valores</p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="bg-muted/30 rounded-lg p-2"><p className="text-muted-foreground">Prêmio Líquido</p><p className="font-semibold text-foreground">{fmt(quote.net_premium)}</p></div>
              <div className="bg-muted/30 rounded-lg p-2"><p className="text-muted-foreground">Prêmio Total</p><p className="font-semibold text-foreground">{fmt(quote.total_premium)}</p></div>
              <div className="bg-muted/30 rounded-lg p-2"><p className="text-muted-foreground">Comissão ({quote.commission_rate_worked || 0}%)</p><p className="font-semibold text-foreground">{fmt(quote.worked_commission)}</p></div>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-foreground mb-2">Dados de Fechamento</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-muted/30 rounded-lg p-2"><p className="text-muted-foreground">E-mail do Segurado</p><p className="font-medium text-foreground">{quote.insured_email || "-"}</p></div>
              {quote.vehicle_document && (
                <div className="bg-muted/30 rounded-lg p-2"><p className="text-muted-foreground">Documento do Veículo</p><p className="font-medium text-foreground">{quote.vehicle_document}</p></div>
              )}
              <div className="bg-muted/30 rounded-lg p-2"><p className="text-muted-foreground">Forma de Pagamento</p><p className="font-medium text-foreground">{paymentLabel(quote.payment_method)}</p></div>
              <div className="bg-muted/30 rounded-lg p-2"><p className="text-muted-foreground">Melhor Dia Vencimento</p><p className="font-medium text-foreground">{quote.due_day || "-"}</p></div>
              <div className="bg-muted/30 rounded-lg p-2 col-span-2"><p className="text-muted-foreground">Dados do Pagamento</p><p className="font-medium text-foreground">{quote.payment_details || "-"}</p></div>
            </div>
          </div>

          {quote.notes && (
            <div>
              <p className="text-xs font-semibold text-foreground mb-1">Observações</p>
              <p className="text-xs text-muted-foreground bg-muted/30 rounded-lg p-2">{quote.notes}</p>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-foreground mb-2">Documentos</p>
            <div className="space-y-1.5">
              {(quote.documents || []).map((doc, i) => (
                <a key={`doc-${i}`} href={doc} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 bg-muted/30 rounded-lg px-3 py-2 border border-border/50 text-xs text-primary hover:underline">
                  <FileText className="h-3.5 w-3.5 shrink-0" /> Proposta da Seguradora {i + 1}
                </a>
              ))}
              {(quote.closed_documents || []).map((doc, i) => (
                <a key={`closed-${i}`} href={doc} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 bg-muted/30 rounded-lg px-3 py-2 border border-border/50 text-xs text-primary hover:underline">
                  <FileText className="h-3.5 w-3.5 shrink-0" /> Proposta Fechada {i + 1}
                </a>
              ))}
              {(!quote.documents || quote.documents.length === 0) && (!quote.closed_documents || quote.closed_documents.length === 0) && (
                <p className="text-xs text-muted-foreground">Nenhum documento anexado</p>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}