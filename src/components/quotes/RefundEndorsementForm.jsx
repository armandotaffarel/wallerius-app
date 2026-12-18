import { useMemo, useState } from "react";
import { ArrowLeft, Paperclip, FileSignature, Plus, Minus, Ban } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyMaskInput from "@/components/shared/CurrencyMaskInput";
import {
  ENDORSEMENT_TYPES,
  FINANCIAL_EFFECTS,
  calcEndorsement,
  commissionRateOf,
} from "@/lib/endorsementCalc";

const fmtBRL = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtDate = (v) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "—");
const today = () => new Date().toISOString().slice(0, 10);
const signed = (v) => `${Number(v) < 0 ? "−" : Number(v) > 0 ? "+" : ""}${fmtBRL(Math.abs(Number(v) || 0))}`;

const EFFECT_ICON = { adicao: Plus, restituicao: Minus, sem_alteracao: Ban };

// Etapa 2: o operador informa apenas o valor a adicionar ou a restituir; o
// sistema calcula a variação de prêmio, a comissão e o prêmio vigente.
export default function RefundEndorsementForm({ policy, processNumber, onSubmit, onBack, saving }) {
  const currentPremium = Number(policy?.premium || policy?.net_premium) || 0;

  const [endorsementType, setEndorsementType] = useState("reducao_premio");
  const [effect, setEffect] = useState("restituicao");
  const [amount, setAmount] = useState(0);
  const [endorsementNumber, setEndorsementNumber] = useState("");
  const [effectDate, setEffectDate] = useState(today());
  const [commissionRate, setCommissionRate] = useState(commissionRateOf(policy));
  const [detail, setDetail] = useState("");
  const [notes, setNotes] = useState("");
  const [documentUrl, setDocumentUrl] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [uploading, setUploading] = useState(false);

  const typeMeta = ENDORSEMENT_TYPES.find((t) => t.value === endorsementType);

  const calc = useMemo(
    () => calcEndorsement({ current_premium: currentPremium, effect, amount, commission_rate: commissionRate }),
    [currentPremium, effect, amount, commissionRate],
  );

  const handleTypeChange = (value) => {
    setEndorsementType(value);
    if (value === "cancelamento_total") {
      setEffect("restituicao");
      setAmount(currentPremium);
    }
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

  const submit = () => onSubmit({
    endorsement_type: endorsementType,
    endorsement_number: endorsementNumber,
    effect_date: effectDate,
    reason: typeMeta?.label || "Endosso",
    detail,
    notes,
    document_url: documentUrl,
    calc,
  });

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-border bg-muted/20 p-3 text-xs space-y-1">
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Apólice</span><span className="font-medium text-foreground">{policy?.policy_number || "—"}</span></div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Processo de endosso</span><span className="font-medium text-foreground">{processNumber || "—"}</span></div>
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

      <div>
        <Label className="text-xs">Efeito financeiro</Label>
        <div className="grid grid-cols-3 gap-2 mt-1">
          {FINANCIAL_EFFECTS.map((e) => {
            const Icon = EFFECT_ICON[e.value];
            const active = effect === e.value;
            return (
              <button
                key={e.value}
                type="button"
                onClick={() => { setEffect(e.value); if (e.value === "sem_alteracao") setAmount(0); }}
                className={`flex flex-col items-center justify-center gap-1 rounded-md border px-2 py-2 text-[11px] font-medium transition-colors ${active ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted/30 text-muted-foreground hover:bg-muted"}`}
              >
                <Icon className="h-3.5 w-3.5" />
                {e.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label className="text-xs">
            {effect === "adicao" ? "Valor a adicionar (R$)" : effect === "restituicao" ? "Valor a restituir (R$)" : "Valor (sem alteração)"}
          </Label>
          <CurrencyMaskInput
            value={effect === "sem_alteracao" ? 0 : amount}
            disabled={effect === "sem_alteracao"}
            onChange={setAmount}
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

      <div className="text-xs space-y-1.5 rounded-md border border-border bg-muted/20 p-3">
        <div className="font-medium text-foreground mb-1">Resumo do endosso</div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Prêmio atual</span><span className="tabular-nums">{fmtBRL(calc.current_premium)}</span></div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">{calc.premium_delta < 0 ? "Restituído ao segurado" : calc.premium_delta > 0 ? "Adicionado ao prêmio" : "Variação de prêmio"}</span>
          <span className={`font-medium tabular-nums ${calc.premium_delta < 0 ? "text-destructive" : "text-foreground"}`}>{signed(calc.premium_delta)}</span>
        </div>
        <div className="flex justify-between gap-3"><span className="text-muted-foreground">Prêmio vigente após o endosso</span><span className="font-medium tabular-nums">{fmtBRL(calc.new_premium)}</span></div>
        <div className="flex justify-between gap-3">
          <span className="text-muted-foreground">Comissão ({calc.commission_rate}% × variação)</span>
          <span className={`font-medium tabular-nums ${calc.commission_delta < 0 ? "text-destructive" : "text-foreground"}`}>{signed(calc.commission_delta)}</span>
        </div>
        {calc.commission_refund > 0 && (
          <div className="flex justify-between gap-3 border-t border-border/60 pt-1.5">
            <span className="text-muted-foreground">Comissão estornada da corretora</span>
            <span className="font-medium text-destructive tabular-nums">{fmtBRL(calc.commission_refund)}</span>
          </div>
        )}
        {calc.premium_delta === 0 && (
          <p className="text-[11px] text-muted-foreground pt-1">Sem alteração de prêmio: o endosso fica registrado na apólice sem efeito financeiro.</p>
        )}
        {calc.exceeds_premium && (
          <p className="text-[11px] text-destructive pt-1">O valor restituído é maior que o prêmio atual da apólice.</p>
        )}
        {calc.premium_delta !== 0 && (
          <p className="text-[11px] text-muted-foreground pt-1">O valor entra no prêmio vigente, na comissão prevista e nos relatórios, somando ou reduzindo.</p>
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
        <Button type="button" size="sm" disabled={saving || uploading} onClick={submit}>
          <FileSignature className="h-3.5 w-3.5" /> {saving ? "Registrando..." : "Registrar endosso"}
        </Button>
      </div>
    </div>
  );
}