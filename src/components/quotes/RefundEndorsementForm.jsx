import { useMemo, useState } from "react";
import { ArrowLeft, Paperclip, FileMinus2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { calcRefund } from "@/lib/refundCalc";

const fmtBRL = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDate = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "—");
const today = () => new Date().toISOString().slice(0, 10);

const REASONS = [
  "Cancelamento a pedido do segurado",
  "Redução de cobertura",
  "Erro de emissão",
  "Devolução de prêmio pela seguradora",
  "Outro",
];

// Etapa 2 do endosso de restituição: dados do endosso + cálculo proporcional
// do prêmio a devolver e da comissão a estornar do vendedor responsável.
export default function RefundEndorsementForm({ policy, onSubmit, onBack, saving }) {
  const [endorsementNumber, setEndorsementNumber] = useState("");
  const [effectDate, setEffectDate] = useState(today());
  const [reason, setReason] = useState(REASONS[0]);
  const [rule, setRule] = useState("pro_rata_restante");
  const [startDate, setStartDate] = useState(policy?.start_date?.slice(0, 10) || "");
  const [endDate, setEndDate] = useState(policy?.end_date?.slice(0, 10) || "");
  const [totalInstallments, setTotalInstallments] = useState(policy?.installments_count || 1);
  const [paidInstallments, setPaidInstallments] = useState(0);
  const [manualPct, setManualPct] = useState(50);
  const [notes, setNotes] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [uploading, setUploading] = useState(false);

  const refund = useMemo(() => calcRefund({
    rule,
    total_premium: policy?.premium || policy?.net_premium || 0,
    net_premium: policy?.net_premium || policy?.premium || 0,
    commission_rate: policy?.commission_rate || 0,
    commission_value: policy?.commission_value || 0,
    total_installments: Number(totalInstallments) || 1,
    paid_installments: Number(paidInstallments) || 0,
    start_date: startDate,
    end_date: endDate,
    refund_date: effectDate,
    manual_factor: rule === "manual_factor" ? Number(manualPct) / 100 : undefined,
  }), [rule, totalInstallments, paidInstallments, manualPct, effectDate, startDate, endDate, policy]);

  // Comprovante do endosso (stored privately).
  const handleUpload = async (e) => {
    const file = (e.target.files || [])[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setDocumentUrl(file_uri);
      setDocumentName(file.name);
    } catch (err) {
      alert("Erro ao enviar arquivo: " + (err?.message || err));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-border bg-muted/20 p-3 text-xs space-y-1">
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Apólice</span><span className="font-medium text-foreground">{policy?.policy_number || "—"}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Cliente</span><span className="font-medium text-foreground text-right">{policy?.client_name || "—"}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Ramo / Seguradora</span><span className="text-right">{[policy?.insurance_line, policy?.insurer].filter(Boolean).join(" · ") || "—"}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Vigência</span><span>{fmtDate(policy?.start_date)} a {fmtDate(policy?.end_date)}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Prêmio</span><span className="font-medium text-foreground">{fmtBRL(policy?.premium || policy?.net_premium)}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Vendedor</span><span>{policy?.salesperson_name || policy?.salesperson_email || "—"}</span></div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Número do endosso</Label>
          <Input value={endorsementNumber} onChange={(e) => setEndorsementNumber(e.target.value)} placeholder="Ex: 01/2026" className="bg-muted/50" />
        </div>
        <div>
          <Label className="text-xs">Data da restituição</Label>
          <Input type="date" value={effectDate} onChange={(e) => setEffectDate(e.target.value)} className="bg-muted/50" />
        </div>
      </div>

      <div>
        <Label className="text-xs">Motivo</Label>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
          <SelectContent>
            {REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Início da vigência</Label>
          <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="bg-muted/50" />
        </div>
        <div>
          <Label className="text-xs">Fim da vigência</Label>
          <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="bg-muted/50" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Regra de cálculo</Label>
          <Select value={rule} onValueChange={setRule}>
            <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="pro_rata_restante">Período restante (proporcional)</SelectItem>
              <SelectItem value="pro_rata_parcela">Prorrata por parcelas</SelectItem>
              <SelectItem value="manual_factor">Fator manual (%)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {rule === "manual_factor" && (
          <div>
            <Label className="text-xs">% restituído</Label>
            <Input type="number" min="0" max="100" value={manualPct} onChange={(e) => setManualPct(e.target.value)} className="bg-muted/50" />
          </div>
        )}
      </div>

      {rule === "pro_rata_parcela" && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label className="text-xs">Total de parcelas</Label>
            <Input type="number" min="1" value={totalInstallments} onChange={(e) => setTotalInstallments(e.target.value)} className="bg-muted/50" />
          </div>
          <div>
            <Label className="text-xs">Parcelas pagas</Label>
            <Input type="number" min="0" max={totalInstallments || 1} value={paidInstallments} onChange={(e) => setPaidInstallments(e.target.value)} className="bg-muted/50" />
          </div>
        </div>
      )}

      <div className="text-xs space-y-1.5 rounded-md border border-border bg-muted/20 p-3">
        <div className="font-medium text-foreground mb-1">Resumo da restituição</div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1">
          <div>Vigência: <span className="font-medium text-foreground">{refund.total_days} dias</span></div>
          <div>Restantes: <span className="font-medium text-foreground">{refund.remaining_days} dias</span></div>
          <div>Fator restituído: <span className="font-medium text-foreground">{refund.factor_pct}%</span></div>
          <div>Prêmio restituído: <span className="font-medium text-foreground">{fmtBRL(refund.premium_refund)}</span></div>
          <div className="col-span-2">Comissão a devolver — <span className="font-medium text-foreground">{policy?.salesperson_name || policy?.salesperson_email || "vendedor"}</span>: <span className="font-medium text-destructive">{fmtBRL(refund.commission_refund)}</span></div>
        </div>
      </div>

      <div>
        <Label className="text-xs">Observações</Label>
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Detalhes do endosso, contato com a seguradora, etc." className="bg-muted/50" />
      </div>

      <div>
        <Label className="text-xs">Comprovante do endosso</Label>
        <div className="flex items-center gap-2 mt-1">
          <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => document.getElementById("refund-doc-input")?.click()}>
            <Paperclip className="h-3.5 w-3.5" /> {uploading ? "Enviando..." : "Anexar arquivo"}
          </Button>
          <input id="refund-doc-input" type="file" className="hidden" onChange={handleUpload} />
          {documentName && <span className="text-xs text-muted-foreground truncate">{documentName}</span>}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 pt-1">
        <Button type="button" variant="ghost" size="sm" onClick={onBack} disabled={saving}>
          <ArrowLeft className="h-3.5 w-3.5" /> Voltar
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={saving || uploading || refund.premium_refund <= 0}
          onClick={() => onSubmit({
            endorsement_number: endorsementNumber,
            effect_date: effectDate,
            reason,
            notes,
            document_url: documentUrl,
            refund,
          })}
        >
          <FileMinus2 className="h-3.5 w-3.5" /> {saving ? "Registrando..." : "Registrar restituição"}
        </Button>
      </div>
    </div>
  );
}