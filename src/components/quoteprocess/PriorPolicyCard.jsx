import { FileText, Download, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("pt-BR") : "-");
const fmtMoney = (v) => (typeof v === "number" && v > 0 ? `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-");

// Exibe os dados da apólice anterior registrados na criação de uma renovação de
// carteira (incluindo o PDF anexado em "Anexar apólice anterior"), para que o
// operador/vendedor não precise reabrir o diálogo de criação para visualizar/anexar.
export default function PriorPolicyCard({ quote }) {
  if (!quote || quote.origem !== "renovacao_carteira") return null;
  if (!quote.prior_policy_number && !quote.prior_insurer && !quote.prior_coverage_end && !quote.prior_apolice_url) {
    return null;
  }
  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <ShieldCheck className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-heading font-semibold text-foreground">Apólice anterior</h3>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
        <div><p className="text-muted-foreground">Nº apólice anterior</p><p className="font-mono font-medium text-foreground">{quote.prior_policy_number || "-"}</p></div>
        <div><p className="text-muted-foreground">Seguradora anterior</p><p className="font-medium text-foreground truncate">{quote.prior_insurer || "-"}</p></div>
        <div><p className="text-muted-foreground">Início vigência anterior</p><p className="font-medium text-foreground">{fmtDate(quote.prior_coverage_start)}</p></div>
        <div><p className="text-muted-foreground">Fim vigência anterior</p><p className="font-medium text-foreground">{fmtDate(quote.prior_coverage_end)}</p></div>
        <div><p className="text-muted-foreground">Prêmio anterior</p><p className="font-medium text-foreground">{fmtMoney(quote.prior_premium)}</p></div>
      </div>
      {quote.prior_apolice_url ? (
        <div className="flex items-center gap-2 rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
          <FileText className="h-4 w-4 text-primary shrink-0" />
          <span className="text-xs text-foreground truncate">{quote.prior_apolice_name || "apolice-anterior.pdf"}</span>
          <a href={quote.prior_apolice_url} target="_blank" rel="noopener noreferrer" download={quote.prior_apolice_name || undefined} className="ml-auto">
            <Button size="sm" variant="outline" className="h-7 px-2 gap-1.5">
              <Download className="h-3.5 w-3.5" /> Baixar
            </Button>
          </a>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Nenhum PDF da apólice anterior foi anexado na criação do processo.</p>
      )}
    </div>
  );
}