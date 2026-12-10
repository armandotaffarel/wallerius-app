import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { FileText, Eye, Download, Send, Plus, Loader2, Pencil, Copy } from "lucide-react";
import { formatDateTimeBR } from "@/lib/dateFormat";
import PresentationFormDialog from "./PresentationFormDialog";
import { cn } from "@/lib/utils";

const STATUS_LABEL = { draft: "Rascunho", generated: "Gerado", sent: "Enviado" };
const STATUS_COLOR = { draft: "bg-muted text-muted-foreground", generated: "bg-primary/10 text-primary", sent: "bg-secondary/10 text-secondary" };

export default function PresentationsTab({ quote, user, canEdit, canSend }) {
  const [presentations, setPresentations] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [settings, setSettings] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [baseVersion, setBaseVersion] = useState(null);
  const [nextVersion, setNextVersion] = useState(1);
  const [sendingId, setSendingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [list, settingsList] = await Promise.all([
      base44.entities.QuotePresentation.filter({ quote_id: quote.id }, "-version"),
      base44.entities.PresentationSettings.list(),
    ]);
    setPresentations(list);
    setSettings(settingsList[0] || null);
    setLoading(false);
  }, [quote.id]);

  useEffect(() => { load(); }, [load]);

  // Abrir editor para nova versão a partir de uma base opcional
  const openNew = (base) => {
    const latest = presentations[0];
    setBaseVersion(base || null);
    setNextVersion(latest ? latest.version + 1 : 1);
    setDialogOpen(true);
  };

  // Abrir editor para edição de uma apresentação existente (como nova versão copiada)
  const openEdit = (p) => {
    setBaseVersion(p);
    setNextVersion((presentations[0]?.version || 0) + 1);
    setDialogOpen(true);
  };

  const handleSend = async (presentation) => {
    setSendingId(presentation.id);
    await base44.entities.QuotePresentation.update(presentation.id, {
      sent_to_salesperson: true,
      sent_at: new Date().toISOString(),
    });
    await Promise.all([
      base44.entities.Notification.create({
        user_email: quote.salesperson_email,
        type: "system",
        title: "Apresentação disponível",
        message: `A apresentação da cotação do processo nº ${quote.process_number} foi disponibilizada para você.`,
        link: `/processo-cotacao?id=${quote.id}`,
        reseller_id: quote.reseller_id || "",
      }),
      base44.entities.QuoteTimeline.create({
        quote_id: quote.id, process_number: quote.process_number,
        user_email: user?.email || "", user_role: user?.role || "",
        event_type: "apresentacao_enviada",
        description: `Apresentação (v${presentation.version}) enviada ao vendedor`,
      }),
    ]);
    setSendingId(null);
    load();
  };

  if (loading) return (
    <div className="flex justify-center py-10">
      <div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
    </div>
  );

  const latest = presentations[0];

  return (
    <div className="space-y-4">
      {/* Cabeçalho */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-heading font-semibold">Apresentações da Cotação</h3>
        {canEdit && (
          <Button size="sm" onClick={() => openNew(latest)} className="bg-primary text-primary-foreground gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            {latest ? "Nova Versão" : "Criar Apresentação"}
          </Button>
        )}
      </div>

      {/* Aviso sem apresentação finalizada */}
      {presentations.filter((p) => p.status === "generated").length === 0 && presentations.length > 0 && (
        <div className="bg-chart-3/10 border border-chart-3/30 text-chart-3 text-xs rounded-lg px-4 py-2">
          Nenhuma apresentação finalizada para este processo. Gere um PDF para disponibilizar ao cliente.
        </div>
      )}

      {/* Lista vazia */}
      {presentations.length === 0 && (
        <div className="bg-card border border-border rounded-xl p-8 text-center">
          <FileText className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm font-medium text-foreground mb-1">Nenhuma apresentação criada</p>
          <p className="text-xs text-muted-foreground mb-4">Crie uma apresentação para gerar a proposta comercial em PDF.</p>
          {canEdit && (
            <Button size="sm" onClick={() => openNew(null)} className="bg-primary text-primary-foreground gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Criar Apresentação
            </Button>
          )}
        </div>
      )}

      {/* Lista de versões */}
      <div className="space-y-2">
        {presentations.map((p) => (
          <div
            key={p.id}
            className={cn(
              "bg-card border rounded-xl p-4 flex items-center justify-between flex-wrap gap-3",
              p.is_current ? "border-primary/30" : "border-border"
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <FileText className="h-4.5 w-4.5 text-primary" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-semibold text-foreground">Versão {p.version}</span>
                  {p.is_current && (
                    <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">Atual</span>
                  )}
                  <span className={cn("text-[10px] px-2 py-0.5 rounded-full font-medium", STATUS_COLOR[p.status] || STATUS_COLOR.draft)}>
                    {STATUS_LABEL[p.status] || p.status}
                  </span>
                  {p.sent_to_salesperson && (
                    <span className="text-[10px] bg-secondary/10 text-secondary px-2 py-0.5 rounded-full">Enviado</span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate">
                  {p.created_by_name || p.created_by_email || "—"}  •  {formatDateTimeBR(p.created_date)}
                  {p.insured_name ? `  •  ${p.insured_name}` : ""}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Ver PDF */}
              {p.pdf_url && (
                <>
                  <Button size="sm" variant="outline" onClick={() => window.open(p.pdf_url, "_blank")} className="h-8 gap-1.5 text-xs">
                    <Eye className="h-3.5 w-3.5" /> Ver
                  </Button>
                  <a href={p.pdf_url} download target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs">
                      <Download className="h-3.5 w-3.5" /> Baixar
                    </Button>
                  </a>
                </>
              )}
              {/* Editar (nova versão copiada) */}
              {canEdit && (
                <Button size="sm" variant="outline" onClick={() => openEdit(p)} className="h-8 gap-1.5 text-xs">
                  <Copy className="h-3.5 w-3.5" /> Criar Nova Versão
                </Button>
              )}
              {/* Enviar ao vendedor */}
              {canSend && p.pdf_url && (
                <Button
                  size="sm"
                  disabled={sendingId === p.id}
                  onClick={() => handleSend(p)}
                  className="h-8 bg-secondary text-secondary-foreground gap-1.5 text-xs"
                >
                  {sendingId === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {p.sent_to_salesperson ? "Reenviar" : "Enviar ao Vendedor"}
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {dialogOpen && (
        <PresentationFormDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          quote={quote}
          baseVersion={baseVersion}
          nextVersion={nextVersion}
          settings={settings}
          user={user}
          onSaved={load}
        />
      )}
    </div>
  );
}