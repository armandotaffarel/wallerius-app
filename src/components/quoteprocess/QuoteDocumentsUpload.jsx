import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Paperclip, X, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

export default function QuoteDocumentsUpload({ form, set }) {
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    const uploaded = [];
    try {
      for (const file of files) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        uploaded.push({ url: file_url, name: file.name });
      }
      if (uploaded.length > 0) set("documents", [...(form.documents || []), ...uploaded]);
    } catch (err) {
      const limit = String(err?.message || "").includes("integration");
      toast({
        title: "Não foi possível anexar o arquivo",
        description: limit
          ? "Os créditos de integração do workspace estão esgotados. Nenhum anexo pode ser enviado até a renovação."
          : err?.message || "Tente novamente em instantes.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeDoc = (doc) => set("documents", (form.documents || []).filter((d) => d !== doc));

  return (
    <div>
      <Label className="text-xs mb-2 block">Documentos (PDF, KML/KMZ, imagens)</Label>
      <label className="flex items-center gap-2 p-3 rounded-lg border border-dashed border-border cursor-pointer hover:border-primary/40 transition-colors">
        <Paperclip className="h-4 w-4 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar arquivos (PDF, KML/KMZ, imagens)"}</span>
        <input type="file" accept="application/pdf,.kml,.kmz,application/vnd.google-earth.kml+xml,application/vnd.google-earth.kmz,image/png,image/jpeg,image/webp,image/gif" multiple className="hidden" onChange={handleUpload} disabled={uploading} />
        {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary ml-auto" />}
      </label>
      {(form.documents || []).length > 0 && (
        <div className="mt-2 space-y-1">
          {form.documents.map((d, i) => {
            const url = typeof d === "string" ? d : d.url;
            const name = typeof d === "string" ? `Documento ${i + 1}` : d.name;
            return (
              <div key={i} className="flex items-center justify-between text-xs bg-muted/30 rounded-md px-2 py-1.5">
                <a href={url} target="_blank" rel="noreferrer" className="text-primary truncate" title={name}>{name}</a>
                <button onClick={() => removeDoc(d)} className="text-muted-foreground hover:text-destructive">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}