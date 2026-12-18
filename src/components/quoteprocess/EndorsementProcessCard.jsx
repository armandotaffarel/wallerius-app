import { FileMinus2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// Resumo do endosso concluído: o processo de cotação existe para registrar o
// que foi feito na apólice (processo do endosso, motivo e valores).
export default function EndorsementProcessCard({ quote, isMaster, onOpenPolicy }) {
  const details = quote?.details || {};
  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2 text-chart-4">
        <FileMinus2 className="h-4 w-4" />
        <h3 className="text-sm font-heading font-semibold">
          Endosso {quote?.endorsement_process_number || ""} registrado na apólice
        </h3>
      </div>
      <p className="text-sm text-foreground">{quote?.notes || "—"}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <p className="text-muted-foreground">Apólice</p>
          <p className="font-medium text-foreground">{details.policy_number || "-"}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Processo do endosso</p>
          <p className="font-medium text-foreground">{quote?.endorsement_process_number || "-"}</p>
        </div>
        <div>
          <p className="text-muted-foreground">Seguradora</p>
          <p className="font-medium text-foreground">{quote?.insurer || "-"}</p>
        </div>
      </div>
      {isMaster && quote?.policy_id && onOpenPolicy && (
        <Button size="sm" variant="outline" onClick={onOpenPolicy}>Abrir apólice</Button>
      )}
    </div>
  );
}