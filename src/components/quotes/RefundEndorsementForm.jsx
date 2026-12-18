import { useMemo, useState } from "react";
import { ArrowLeft, Paperclip, FileSignature } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ENDORSEMENT_TYPES,
  calcEndorsement,
  commissionRateOf,
} from "@/lib/endorsementCalc";

const fmtBRL = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDate = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "—");
const today = () => new Date().toISOString().slice(0, 10);
const signed = (v) => `${Number(v) < 0 ? "−" : Number(v) > 0 ? "+" : ""}${fmtBRL(Math.abs(Number(v) || 0))}`;

// Etapa 2: dados do endosso + cálculo no padrão da seguradora (comissão
// proporcional à variação de prêmio).
export default function RefundEndorsementForm({ policy, onSubmit, onBack, saving }) {
  const currentPremium = Number(policy?.premium || policy?.net_premium) || 0;

  const [endorsementType, setEndorsementType] = useState("reducao_premio");
  const [endorsementNumber, setEndorsementNumber] = useState("");
  const [effectDate, setEffectDate] = useState(today());
  const [newPremium, setNewPremium] = useState(currentPremium);
  const [commissionRate, setCommissionRate] = useState(commissionRateOf(policy));
  const [detail, setDetail] = useState("");
  const [notes, setNotes] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [uploading, setUploading] = useState(false);

  const typeMeta = ENDORSEMENT_TYPES.find((t) => t.value === endorsementType);

  const calc = useMemo(
    () => calcEndorsement({ current_premium: currentPremium, new_premium: newPremium, commission_rate: commissionRate }),
    [currentPremium, newPremium, commissionRate],
  );

  const handleTypeChange = (value) => {
    setEndorsementType(value);
    if (value === "cancelamento_total") setNewPremium(0);
  };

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
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Prêmio atual</span><span className="font-medium text-foreground">{fmtBRL(currentPremium)}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Vendedor</span><span>{policy?.salesperson_name || policy?.salesperson_email || "—"}</span></div>
      </div>

      <div>
        <Label className="text-xs">Tipo de endosso</Label>
        <Select value={endorsementType} onValueChange={handleTypeChange}>
          <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
          <SelectContent>
            {ENDORSEMENT_TYPES.map((t) => (
              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Número do endosso</Label>
          <Input value={endorsementNumber} onChange={(e) => setEndorsementNumber(e.target.value)} placeholder="Ex: 01/2026" className="bg-muted/50" />
        </div>
        <div>
          <Label className="text-xs">Data do endosso</Label>
          <Input type="date" value={effectDate} onChange={(e) => setEffectDate(e.target.value)} className="bg-muted/50" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">Prêmio total após o endosso (R$)</Label>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={newPremium}
            onChange={(e) => setNewPremium(e.target.value)}
            className="bg-muted/50"
          />
        </div>
        <div>
          <Label className="text-xs">Comissão da seguradora (%)</Label>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={commissionRate}
            onChange={(e) => setCommissionRate(e.target.value)}
            className="bg-muted/50"
          />
        </div>
      </div>

      <div className="text-xs space-y-1.5 rounded-md border border-border bg-muted/20 p-3">
        <div className="font-medium text-foreground mb-1">Resumo do endosso</div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Prêmio atual</span><span className="tabular-nums">{fmtBRL(calc.current_premium)}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Prêmio após o endosso</span><span className="tabular-nums">{fmtBRL(calc.new_premium)}</span></div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">Variação de prêmio</span>
          <span className={`font-medium tabular-nums ${calc.premium_delta < 0 ? "text-destructive" : "text-foreground"}`}>{signed(calc.premium_delta)}</span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">Comissão ({calc.commission_rate}% × variação)</span>
          <span className={`font-medium tabular-nums ${calc.commission_delta < 0 ? "text-destructive" : "text-foreground"}`}>{signed(calc.commission_delta)}</span>
        </div>
        {calc.premium_refund > 0 && (
          <div className="flex justify-between gap-3 border-t border-border/60 pt-1.5">
            <span className="text-muted-foreground">Restituído ao segurado</span>
            <span className="font-medium text-foreground tabular-nums">{fmtBRL(calc.premium_refund)}</span>
          </div>
        )}
        {calc.commission_refund > 0 && (
          <div className="flex justify-between gap-3">
            <span className="text-muted-foreground">Comissão estornada da corretora</span>
            <span className="font-medium text-destructive tabular-nums">{fmtBRL(calc.commission_refund)}</span>
          </div>
        )}
        {calc.premium_delta === 0 && (
          <p className="text-[11px] text-muted-foreground pt-1">Sem alteração de prêmio: o endosso fica registrado na apólice sem efeito financeiro.</p>
        )}
      </div>

      <div>
        <Label className="text-xs">Motivo / detalhe do endosso</Label>
        <Input value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="Ex: troca do veículo placa ABC1D23 pelo placa XYZ4E56" className="bg-muted/50" />
      </div>

      <div>
        <Label className="text-xs">Observações</Label>
        <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Contato com a seguradora, condições, etc." className="bg-muted/50" />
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
          disabled={saving || uploading}
          onClick={() => onSubmit({
            endorsement_type: endorsementType,
            endorsement_number: endorsementNumber,
            effect_date: effectDate,
            reason: typeMeta?.label || "Endosso",
            detail,
            notes,
            document_url: documentUrl,
            calc,
          })}
        >
          <FileSignature className="h-3.5 w-3.5" /> {saving ? "Registrando..." : "Registrar endosso"}
        </Button>
      </div>
    </div>
  );
}