import { useState, useEffect } from "react";
import { Trash2, FileText, ClipboardList, DollarSign, User, ListTodo } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { formatDateTimeBR } from "@/lib/dateFormat";

const entityLabels = { policy: "Apólice", quote: "Cotação/Fechamento", commission: "Comissão", client: "Cliente", task: "Tarefa", crm_opportunity: "Oportunidade" };

export default function ExclusionLogPanel() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    base44.entities.ExclusionLog.list("-created_date", 300).then((data) => {
      setLogs(data);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return <div className="flex justify-center py-16"><div className="w-6 h-6 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
  }

  return (
    <div className="bg-card border border-border rounded-xl p-5">
      <div className="flex items-center gap-2 mb-1">
        <Trash2 className="h-4 w-4 text-destructive" />
        <h3 className="text-sm font-semibold text-foreground">Registros de Exclusão</h3>
      </div>
      <p className="text-xs text-muted-foreground mb-4">Registro restrito ao MASTER. Exclusões de apólices, cotações/fechamentos, comissões, clientes e tarefas/oportunidades do CRM.</p>

      {logs.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-10">Nenhuma exclusão registrada</p>
      ) : (
        <div className="space-y-2 max-h-[600px] overflow-y-auto">
          {logs.map((log) => {
            const label = entityLabels[log.entity_type] || log.entity_type;
            const recordLabel = (log.record_label || "").trim();
            const labelPattern = new RegExp(`^${label}\\s*[—-]\\s*`, "i");
            const cleanLabel = recordLabel.replace(labelPattern, "");
            const showRecord = cleanLabel.length > 0;
            return (
            <div key={log.id} className="border border-border/60 rounded-lg p-3">
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <div className="flex items-center gap-2">
                  {log.entity_type === "policy"
                    ? <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                    : log.entity_type === "quote"
                      ? <ClipboardList className="h-3.5 w-3.5 text-muted-foreground" />
                      : log.entity_type === "commission"
                        ? <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                        : log.entity_type === "task"
                          ? <ListTodo className="h-3.5 w-3.5 text-muted-foreground" />
                          : <User className="h-3.5 w-3.5 text-muted-foreground" />}
                  <span className="text-xs font-medium text-foreground">{label}</span>
                  {showRecord && <span className="text-xs text-muted-foreground"> — {cleanLabel}</span>}
                </div>
                <span className="text-[11px] text-muted-foreground shrink-0">{formatDateTimeBR(log.created_date)}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Excluído por <span className="text-foreground font-medium">{log.deleted_by_name || log.deleted_by_email || "Desconhecido"}</span>
              </p>
              <button
                onClick={() => setExpanded(expanded === log.id ? null : log.id)}
                className="text-[11px] text-primary mt-1.5 hover:underline"
              >
                {expanded === log.id ? "Ocultar dados" : "Ver dados excluídos"}
              </button>
              {expanded === log.id && log.previous_values && (
                <pre className="mt-2 text-[10px] text-muted-foreground bg-muted/40 rounded-md p-2 max-h-48 overflow-auto whitespace-pre-wrap break-all">
                  {JSON.stringify(log.previous_values, null, 2)}
                </pre>
              )}
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}