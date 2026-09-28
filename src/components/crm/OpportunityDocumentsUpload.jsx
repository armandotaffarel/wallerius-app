import { useState } from "react";
import { Upload, FileText, X, Loader2, Shield } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Label } from "@/components/ui/label";

const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.xls,.xlsx,.csv,.doc,.docx,.txt";

export default function OpportunityDocumentsUpload({ documents, onChange }) {
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      onChange([...(documents || []), { name: file.name, url: file_uri }]);
    } catch (err) {
      console.error("Falha no upload privado:", err);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleRemove = (idx) => {
    onChange((documents || []).filter((_, i) => i !== idx));
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <Label className="text-xs">PDF, imagens, planilhas e documentos</Label>
        <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"><Shield className="h-3 w-3" /> Armazenamento privado</span>
      </div>
      <div className="space-y-1.5 mt-1">
        {(documents || []).map((d, i) => (
          <div key={i} className="flex items-center justify-between gap-2 bg-muted/30 rounded-md px-2.5 py-1.5 border border-border/50">
            <span className="flex items-center gap-1.5 text-xs text-primary truncate">
              <FileText className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{d.name || `Documento ${i + 1}`}</span>
            </span>
            <button type="button" onClick={() => handleRemove(i)} className="text-muted-foreground hover:text-destructive shrink-0">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
        <label className="flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20 hover:border-primary/40 transition-colors">
          {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4 text-muted-foreground" />}
          <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar arquivo (PDF, imagem, planilha, documento)"}</span>
          <input type="file" accept={ACCEPT} className="hidden" onChange={handleUpload} disabled={uploading} />
        </label>
        <p className="text-[10px] text-muted-foreground">Novos anexos ficam em armazenamento privado — acesso restrito ao vendedor que criou.</p>
      </div>
    </div>
  );
}