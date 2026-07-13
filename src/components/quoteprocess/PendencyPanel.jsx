import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { AlertCircle, Paperclip, X, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export function RequestPendencyDialog({ open, onOpenChange, onSubmit }) {
  const [description, setDescription] = useState("");
  const [documentsNeeded, setDocumentsNeeded] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    await onSubmit({ description, documents_needed: documentsNeeded });
    setSaving(false);
    setDescription(""); setDocumentsNeeded("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-md">
        <DialogHeader><DialogTitle className="font-heading">Solicitar Pendência</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div><Label className="text-xs">Descrição da pendência *</Label><Textarea required value={description} onChange={(e) => setDescription(e.target.value)} rows={3} className="bg-muted/50" /></div>
          <div><Label className="text-xs">Documentos necessários</Label><Input value={documentsNeeded} onChange={(e) => setDocumentsNeeded(e.target.value)} className="bg-muted/50" /></div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">{saving ? "Enviando..." : "Enviar Pendência"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function PendencyPanel({ pendency, canRespond, onRespond }) {
  const [response, setResponse] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  if (!pendency) return null;

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    setAttachmentUrl(file_url);
    setUploading(false);
    e.target.value = "";
  };

  const handleRespond = async () => {
    setSaving(true);
    await onRespond(pendency.id, response, attachmentUrl);
    setSaving(false);
  };

  return (
    <div className="bg-destructive/5 border border-destructive/20 rounded-xl p-4 space-y-2">
      <div className="flex items-center gap-2 text-destructive">
        <AlertCircle className="h-4 w-4" />
        <h3 className="text-sm font-heading font-semibold">Pendência aberta</h3>
      </div>
      <p className="text-sm text-foreground">{pendency.description}</p>
      {pendency.documents_needed && <p className="text-xs text-muted-foreground">Documentos necessários: {pendency.documents_needed}</p>}
      {canRespond && (
        <div className="space-y-2 pt-2">
          <Textarea placeholder="Sua resposta..." value={response} onChange={(e) => setResponse(e.target.value)} rows={3} className="bg-muted/50" />
          <label className="flex items-center gap-2 p-2.5 rounded-lg border border-dashed border-border cursor-pointer hover:border-primary/40 transition-colors w-fit">
            <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar documento"}</span>
            <input type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
            {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
          </label>
          {attachmentUrl && (
            <div className="flex items-center justify-between text-xs bg-muted/30 rounded-md px-2 py-1.5 w-fit gap-3">
              <a href={attachmentUrl} target="_blank" rel="noreferrer" className="text-primary">Documento anexado</a>
              <button onClick={() => setAttachmentUrl("")} className="text-muted-foreground hover:text-destructive"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
          <Button size="sm" disabled={saving || !response} onClick={handleRespond} className="bg-primary text-primary-foreground">{saving ? "Enviando..." : "Responder Pendência"}</Button>
        </div>
      )}
    </div>
  );
}