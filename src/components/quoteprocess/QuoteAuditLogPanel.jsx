import { useState, useEffect } from "react";
import { ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { formatDateTimeBR } from "@/lib/dateFormat";

const actionLabels = { create: "Criação", update: "Alteração", delete: "Exclusão" };

function formatValue(v) {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export default function QuoteAuditLogPanel({ quoteId }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.entities.AuditLog.filter({ entity_type: "quote", entity_id: quoteId }, "-created_date").then((data) => {
      setLogs(data);
      setLoading(false);
    });
  }, [quoteId]);

  if (loading) {
    return <div className="flex justify-center py-10"><div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <ShieldCheck className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-heading font-semibold">Log de Auditoria do Processo</h3>
      </div>
      {logs.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma alteração registrada ainda.</p>
      ) : (
        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          {logs.map((log) => (
            <div key={log.id} className="border border-border/60 rounded-lg p-3 text-xs">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-medium text-foreground">{actionLabels[log.action] || log.action}</span>
                <span className="text-[11px] text-muted-foreground">
                  {formatDateTimeBR(log.created_date)}
                </span>
              </div>
              <p className="text-muted-foreground mb-1">
                Por <span className="text-foreground font-medium">{log.user_name || log.user_email || "Desconhecido"}</span>
              </p>
              {log.changed_fields?.length > 0 && (
                <div className="space-y-0.5">
                  {log.changed_fields.map((f) => (
                    <p key={f} className="text-[11px]">
                      <span className="text-muted-foreground">{f}:</span>{" "}
                      <span className="text-destructive/80 line-through">{formatValue(log.previous_values?.[f])}</span>{" "}
                      → <span className="text-primary">{formatValue(log.new_values?.[f])}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}