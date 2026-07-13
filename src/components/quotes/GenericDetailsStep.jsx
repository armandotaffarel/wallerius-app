import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Paperclip, X, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function GenericDetailsStep({ form, set }) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    const uploaded = [];
    for (const file of files) {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      uploaded.push(file_url);
    }
    set("documents", [...(form.documents || []), ...uploaded]);
    setUploading(false);
    e.target.value = "";
  };

  const removeDoc = (url) => set("documents", (form.documents || []).filter(d => d !== url));

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Detalhes</h3>
      <div>
        <Label className="text-xs">Observações</Label>
        <Textarea value={form.notes || ""} onChange={e => set("notes", e.target.value)} rows={4} placeholder="Coloque aqui o que precisar" className="bg-muted/50" />
      </div>
      <div>
        <Label className="text-xs mb-2 block">Documentos (PDF)</Label>
        <label className="flex items-center gap-2 p-3 rounded-lg border border-dashed border-border cursor-pointer hover:border-primary/40 transition-colors">
          <Paperclip className="h-4 w-4 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar documento do veículo, CNH, etc."}</span>
          <input type="file" accept="application/pdf" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
          {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary ml-auto" />}
        </label>
        {(form.documents || []).length > 0 && (
          <div className="mt-2 space-y-1">
            {form.documents.map((d, i) => (
              <div key={i} className="flex items-center justify-between text-xs bg-muted/30 rounded-md px-2 py-1.5">
                <a href={d} target="_blank" rel="noreferrer" className="text-primary truncate">{`Documento ${i + 1}`}</a>
                <button onClick={() => removeDoc(d)} className="text-muted-foreground hover:text-destructive"><X className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}