import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { loadFullReportData, buildFullReport, exportFullReport } from "@/lib/fullExcelReport";

// Gera o arquivo .xlsx completo (fechamentos, cancelamentos, endossos, comissões,
// cotações e conversão). Somente o master recebe os valores de comissão.
export default function FullReportExportButton({ userRole }) {
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();

  const handleExport = async () => {
    setBusy(true);
    try {
      const data = await loadFullReportData();
      const sheets = buildFullReport({ ...data, canSeeCommission: userRole === "master" });
      exportFullReport(sheets, `wallerius_relatorio_completo_${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast({
        title: "Relatório completo gerado",
        description: "O arquivo Excel foi baixado com todas as abas.",
      });
    } catch (e) {
      toast({
        title: "Não foi possível gerar o relatório",
        description: "Tente novamente em alguns instantes.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={handleExport} disabled={busy}>
      <FileSpreadsheet className="h-4 w-4 mr-2" />
      {busy ? "Gerando..." : "Relatório Completo (Excel)"}
    </Button>
  );
}