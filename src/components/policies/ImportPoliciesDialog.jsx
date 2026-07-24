import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { Upload, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function ImportPoliciesDialog({ open, onOpenChange, onImported }) {
  const [file, setFile] = useState(null);
  const [importing, setImporting] = useState(false);
  const { toast } = useToast();

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      const res = await base44.functions.invoke("importFechamentosExcel", { file_url });
      const { imported, deleted } = res.data;
      toast({ title: "Importação concluída", description: `${imported} fechamento(s) importado(s), substituindo ${deleted} registro(s) anterior(es).` });
      onImported?.();
      onOpenChange(false);
      setFile(null);
    } catch (err) {
      toast({ title: "Erro na importação", description: err.message, variant: "destructive" });
    }
    setImporting(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading">Importar Fechamentos (Excel)</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Envie a planilha de fechamentos (pode conter várias abas, uma por revenda). Esta importação <strong>substitui</strong> todos os fechamentos importados anteriormente pelos dados atualizados.
          </p>
          <div>
            <Label className="text-xs">Arquivo Excel</Label>
            <label className="mt-1 flex items-center gap-2 cursor-pointer border border-dashed border-border rounded-lg px-3 py-2.5 hover:bg-muted/20 transition-colors">
              <Upload className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground truncate">{file ? file.name : "Selecionar arquivo .xlsx"}</span>
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="button" disabled={!file || importing} onClick={handleImport} className="bg-primary text-primary-foreground">
              {importing ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Importando...</> : "Importar"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}