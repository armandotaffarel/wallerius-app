import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Database, Download, RefreshCw, Clock, AlertCircle, CheckCircle2 } from "lucide-react";

// Painel de Backups do Banco: lista os backups horários gerados pelo workflow
// databaseBackupExport, permite baixar cada CSV (via signed URL do storage
// privado) e disparar um backup manual. Master-only (a entidade é master-only).
export default function BackupsPanel() {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [downloading, setDownloading] = useState(null);
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await base44.entities.DatabaseBackup.filter({}, { sort: "-backup_at", limit: 50 });
      setBackups(res?.items || []);
    } catch (e) {
      setMsg("Não foi possível carregar os backups.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleGenerate = async () => {
    setGenerating(true);
    setMsg("");
    try {
      await base44.functions.invoke("databaseBackupExport", {});
      await load();
      setMsg("Backup gerado com sucesso.");
    } catch (e) {
      setMsg("Falha ao gerar o backup.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async (file) => {
    setDownloading(file.file_uri);
    try {
      const res = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: file.file_uri });
      if (res?.signed_url) window.open(res.signed_url, "_blank");
    } catch (e) {
      setMsg("Não foi possível gerar o link de download.");
    } finally {
      setDownloading(null);
    }
  };

  const fmtDate = (iso) => {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    } catch { return iso; }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-heading font-semibold text-foreground flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            Backups do Banco de Dados
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Exportação horária das entidades principais em CSV, armazenada no storage privado da Base44. Nada sai da plataforma.
          </p>
        </div>
        <Button onClick={handleGenerate} disabled={generating} className="shrink-0">
          <RefreshCw className={`h-4 w-4 ${generating ? "animate-spin" : ""}`} />
          {generating ? "Gerando..." : "Gerar backup agora"}
        </Button>
      </div>

      {msg && (
        <p className={`text-xs flex items-center gap-1.5 ${msg.includes("sucesso") ? "text-secondary" : "text-destructive"}`}>
          {msg.includes("sucesso") ? <CheckCircle2 className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
          {msg}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-7 h-7 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : !backups.length ? (
        <div className="text-center py-12 text-sm text-muted-foreground border border-dashed border-border rounded-xl">
          Nenhum backup ainda. O primeiro backup horário aparecerá aqui automaticamente, ou clique em "Gerar backup agora".
        </div>
      ) : (
        <div className="space-y-3">
          {backups.map((b) => (
            <div key={b.id} className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium text-foreground">{fmtDate(b.backup_at)}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${b.triggered_by === "manual" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                    {b.triggered_by === "manual" ? "Manual" : "Horário"}
                  </span>
                </div>
                <span className="text-xs text-muted-foreground">{b.total_records || 0} registros · {(b.files || []).length} arquivos</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(b.files || []).map((f) => (
                  <button
                    key={f.file_uri}
                    onClick={() => handleDownload(f)}
                    disabled={downloading === f.file_uri}
                    className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border border-border bg-muted/30 hover:bg-muted hover:border-primary/30 transition-colors disabled:opacity-50"
                    title={`Baixar ${f.entity}.csv (${f.rows} registros)`}
                  >
                    {downloading === f.file_uri ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
                    {f.entity} <span className="text-muted-foreground">({f.rows})</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}