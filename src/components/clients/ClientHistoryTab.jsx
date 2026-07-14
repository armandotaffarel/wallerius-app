import { useState, useEffect } from "react";
import { History } from "lucide-react";
import { base44 } from "@/api/base44Client";

const actionLabels = { create: "Criação", update: "Alteração", delete: "Exclusão" };
const actionColors = {
  create: "bg-primary/10 text-primary border-primary/20",
  update: "bg-chart-3/10 text-chart-3 border-chart-3/20",
  delete: "bg-destructive/10 text-destructive border-destructive/20",
};

export default function ClientHistoryTab({ clientId }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!clientId) { setLoading(false); return; }
    setLoading(true);
    base44.entities.AuditLog.filter({ entity_type: "client", entity_id: clientId }, "-created_date", 100).then((data) => {
      setLogs(data);
      setLoading(false);
    });
  }, [clientId]);

  if (loading) {
    return <div className="flex justify-center py-10"><div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  if (logs.length === 0) {
    return (
      <div className="text-center py-10">
        <History className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
        <p className="text-sm text-muted-foreground">Nenhuma alteração registrada ainda</p>
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[420px] overflow-y-auto">
      {logs.map((log) => (
        <div key={log.id} className="border border-border/60 rounded-lg p-3">
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${actionColors[log.action] || "bg-muted text-muted-foreground border-border"}`}>
              {actionLabels[log.action] || log.action}
            </span>
            <span className="text-[11px] text-muted-foreground shrink-0">
              {new Date(log.created_date).toLocaleString("pt-BR")}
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
  );
}