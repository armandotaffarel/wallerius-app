import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { FileText, Eye, Download, Send, Plus, Loader2 } from "lucide-react";
import { formatDateTimeBR } from "@/lib/dateFormat";
import PresentationFormDialog from "./PresentationFormDialog";

export default function PresentationsTab({ quote, user, canEdit, canSend }) {
  const [presentations, setPresentations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [baseVersion, setBaseVersion] = useState(null);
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

  const openNew = (base) => { setBaseVersion(base || null); setDialogOpen(true); };

  const handleSend = async (presentation) => {
    setSendingId(presentation.id);
    await base44.entities.QuotePresentation.update(presentation.id, { sent_to_salesperson: true, sent_at: new Date().toISOString() });
    await base44.entities.Notification.create({
      user_email: quote.salesperson_email, type: "system",
      title: "Apresentação disponível", message: `A apresentação da cotação do processo nº ${quote.process_number} foi disponibilizada para você.`,
      link: `/quote-process?id=${quote.id}`, reseller_id: quote.reseller_id || "",
    });
    await base44.entities.QuoteTimeline.create({
      quote_id: quote.id, process_number: quote.process_number, user_email: user?.email || "", user_role: user?.role || "",
      event_type: "apresentacao_enviada", description: `Apresentação (versão ${presentation.version}) enviada ao vendedor`,
    });
    setSendingId(null);
    load();
  };

  if (loading) return <div className="flex justify-center py-10"><div className="w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;

  const latest = presentations[0];
  const nextVersion = latest ? latest.version + 1 : 1;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-heading font-semibold">Apresentações da Cotação</h3>
        {canEdit && (
          <Button size="sm" onClick={() => openNew(latest)} className="bg-primary text-primary-foreground gap-1.5">
            <Plus className="h-3.5 w-3.5" /> {latest ? "Gerar Nova Versão" : "Criar Apresentação"}
          </Button>
        )}
      </div>

      {presentations.length === 0 && (
        <div className="bg-card border border-border rounded-xl p-6 text-center">
          <FileText className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">Nenhuma apresentação criada ainda para este processo.</p>
        </div>
      )}

      <div className="space-y-2">
        {presentations.map((p) => (
          <div key={p.id} className="bg-card border border-border rounded-xl p-4 flex items-center justify-between flex-wrap gap-2">
            <div>
              <p className="text-sm font-medium text-foreground">
                Versão {p.version} {p.is_current && <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full ml-1">Atual</span>}
                {p.status === "draft" && <span className="text-[10px] bg-muted text-muted-foreground px-2 py-0.5 rounded-full ml-1">Rascunho</span>}
              </p>
              <p className="text-xs text-muted-foreground">
                {p.created_by_name || p.created_by_email} • {formatDateTimeBR(p.created_date)}
                {p.sent_to_salesperson && " • Enviado ao vendedor"}
              </p>
            </div>
            <div className="flex gap-2">
              {p.pdf_url && (
                <>
                  <Button size="sm" variant="outline" onClick={() => window.open(p.pdf_url, "_blank")} className="gap-1.5">
                    <Eye className="h-3.5 w-3.5" /> Ver
                  </Button>
                  <a href={p.pdf_url} download target="_blank" rel="noreferrer">
                    <Button size="sm" variant="outline" className="gap-1.5"><Download className="h-3.5 w-3.5" /> Baixar</Button>
                  </a>
                </>
              )}
              {canSend && p.pdf_url && (
                <Button size="sm" disabled={sendingId === p.id} onClick={() => handleSend(p)} className="bg-secondary text-secondary-foreground gap-1.5">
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