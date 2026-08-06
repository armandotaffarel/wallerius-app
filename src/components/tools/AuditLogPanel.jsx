import { useState, useEffect } from "react";
import { History, FileText, DollarSign, ClipboardList } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { formatDateTimeBR } from "@/lib/dateFormat";

const actionLabels = { create: "Criação", update: "Alteração", delete: "Exclusão" };
const actionColors = {
  create: "bg-primary/10 text-primary border-primary/20",
  update: "bg-chart-3/10 text-chart-3 border-chart-3/20",
  delete: "bg-destructive/10 text-destructive border-destructive/20",
};
const entityLabels = { policy: "Apólice", quote: "Cotação/Fechamento", commission: "Comissão" };

export default function AuditLogPanel() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    base44.entities.AuditLog.list("-created_date", 300).then((data) => {
      setLogs(data);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <History className="h-4 w-4 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">Histórico de Alterações — Cotações, Fechamentos e Apólices</h3>
      </div>

      {logs.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10">Nenhuma alteração registrada ainda</p>
      ) : (
        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          {logs.map((log) => (
            <div key={log.id} className="border border-border/60 rounded-lg p-3">
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <div className="flex items-center gap-2">
                  {log.entity_type === "policy"
                    ? <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                    : log.entity_type === "quote"
                      ? <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" />
                      : <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />}
                  <span className="text-xs font-medium text-foreground">{entityLabels[log.entity_type] || log.entity_type}</span>
                  {log.record_label && <span className="text-xs text-muted-foreground">— {log.record_label}</span>}
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${actionColors[log.action] || "bg-muted text-muted-foreground border-border"}`}>
                    {actionLabels[log.action] || log.action}
                  </span>
                </div>
                <span className="text-[11px] text-muted-foreground shrink-0">
                  {formatDateTimeBR(log.created_date)}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                Por <span className="text-foreground font-medium">{log.user_name || log.user_email || "Desconhecido"}</span>
                {log.user_email && log.user_name ? ` (${log.user_email})` : ""}
              </p>
              {log.action === "update" && log.changed_fields?.length > 0 && (
                <p className="text-[11px] text-muted-foreground mt-1">
                  Campos alterados: <span className="text-foreground">{log.changed_fields.join(", ")}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}