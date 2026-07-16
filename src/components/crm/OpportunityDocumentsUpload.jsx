import { useState } from "react";
import { Upload, FileText, X, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Label } from "@/components/ui/label";

export default function OpportunityDocumentsUpload({ documents, onChange }) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await base44.integrations.Core.UploadFile({ file });
    onChange([...(documents || []), { name: file.name, url: file_url }]);
    setUploading(false);
    e.target.value = "";
  };

  const handleRemove = (idx) => {
    onChange((documents || []).filter((_, i) => i !== idx));
  };

  return (
    <div>
      <Label className="text-xs">Documentos (apólices em PDF, relação de veículos em Excel)</Label>
      <div className="space-y-1.5 mt-1">
        {(documents || []).map((d, i) => (
          <div key={i} className="flex items-center justify-between gap-2 bg-muted/30 rounded-md px-2.5 py-1.5 border border-border/50">
            <a href={d.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-xs text-primary hover:underline truncate">
              <FileText className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{d.name || `Documento ${i + 1}`}</span>
            </a>
            <button type="button" onClick={() => handleRemove(i)} className="text-muted-foreground hover:text-destructive shrink-0">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        <label className="flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20 hover:border-primary/40 transition-colors">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
          <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar arquivo (PDF ou Excel)"}</span>
          <input type="file" accept=".pdf,.xls,.xlsx,.csv" className="hidden" onChange={handleUpload} disabled={uploading} />
        </label>
      </div>
    </div>
  );
}