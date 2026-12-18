import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Paperclip, X, Loader2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/lib/userDisplay";
import { logChange } from "@/lib/auditLog";
import { MOVEMENT_TYPES, originalCommission, round, fmtBRL } from "@/lib/postEmission";
import { calcCancellation } from "@/lib/cancellationCalc";
import { calcRefund } from "@/lib/refundCalc";
import { nextEndorsementProcessNumber } from "@/lib/endorsementProcess";
import { updatePolicyRecord } from "@/lib/policyRecord";

// Dialog genérico para registrar movimentações pós-emissão (endosso, cancelamento,
// estorno, reativação, etc.). Nunca altera a apólice original; cria uma
// PolicyMovement e, para cancelamento, cancela as parcelas futuras da agenda.
export default function MovementDialog({ open, onOpenChange, policy, user, type, onSaved }) {
  const meta = MOVEMENT_TYPES[type] || {};
  const [reason, setReason] = useState("");
  const [endorsementNumber, setEndorsementNumber] = useState("");
  const [premiumDelta, setPremiumDelta] = useState(0);
  const [commissionDelta, setCommissionDelta] = useState(0);
  const [value, setValue] = useState(0);
  const [effectDate, setEffectDate] = useState(new Date().toISOString().slice(0, 10));
  const [documentUrl, setDocumentUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [cancelFrom, setCancelFrom] = useState(1);
  const [cancelTotalInstallments, setCancelTotalInstallments] = useState(policy?.installments_count || 12);
  const [cancelPaidInstallments, setCancelPaidInstallments] = useState(0);
  const [cancelStartDate, setCancelStartDate] = useState(policy?.start_date?.slice(0, 10) || "");
  const [cancelEndDate, setCancelEndDate] = useState(policy?.end_date?.slice(0, 10) || "");
  // 'auto' = regra padrão (prorrata temporária para solicitação; prorrata por parcela
  // para inadimplência). Opções manuais sobrepõem quando a seguradora envia fator próprio.
  const [cancelRule, setCancelRule] = useState("auto");
  const [cancelManualFactorPct, setCancelManualFactorPct] = useState(50);
  // Endosso de restituição: devolve ao segurado a parte do prêmio não consumida
  // e estorna do vendedor responsável a comissão na mesma proporção.
  const [refundRule, setRefundRule] = useState("pro_rata_restante");
  const [refundManualPct, setRefundManualPct] = useState(50);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [documentName, setDocumentName] = useState("");

  const isEndosso = type === "endosso_aumento" || type === "endosso_reducao";
  const isCancel = type === "cancelamento_solicitado" || type === "cancelamento_inadimplencia";
  const isEstorno = type === "estorno";
  const isRestituicao = type === "endosso_restituicao";
  // Apenas master/admin verificam os cálculos de comissão do cancelamento.
  // Operadores (backoffice) informam somente parcelas pagas, motivo e PDF.
  const isMaster = ["master", "admin"].includes(user?.role);

  // Pré-cálculo do cancelamento conforme a regra selecionada — alimenta o
  // resumo do formulário e os deltas que serão gravados na PolicyMovement.
  const cancelResult = useMemo(() => {
    if (!isCancel) return null;
    const reason_type = type === "cancelamento_inadimplencia" ? "inadimplencia" : "solicitado";
    const method =
      cancelRule === "manual_factor" ? "manual"
      : cancelRule === "pro_rata_temporal" ? "pro_rata_temporal"
      : cancelRule === "pro_rata_parcela" ? "pro_rata_parcela"
      : undefined;
    return calcCancellation({
      reason_type,
      method,
      total_premium: policy?.premium || policy?.net_premium || 0,
      net_premium: policy?.net_premium || policy?.premium || 0,
      commission_rate: policy?.commission_rate || 0,
      commission_value: policy?.commission_value || 0,
      total_installments: Number(cancelTotalInstallments) || 1,
      paid_installments: Number(cancelPaidInstallments) || 0,
      start_date: cancelStartDate,
      end_date: cancelEndDate,
      cancellation_date: effectDate,
      manual_factor: cancelRule === "manual_factor" ? Number(cancelManualFactorPct) / 100 : undefined,
    });
  }, [isCancel, type, cancelRule, cancelTotalInstallments, cancelPaidInstallments, cancelStartDate, cancelEndDate, effectDate, cancelManualFactorPct, policy]);

  // Cálculo proporcional da restituição (período restante, parcelas ou fator manual).
  const refundResult = useMemo(() => {
    if (!isRestituicao) return null;
    return calcRefund({
      rule: refundRule,
      total_premium: policy?.premium || policy?.net_premium || 0,
      net_premium: policy?.net_premium || policy?.premium || 0,
      commission_rate: policy?.commission_rate || 0,
      commission_value: policy?.commission_value || 0,
      total_installments: Number(cancelTotalInstallments) || 1,
      paid_installments: Number(cancelPaidInstallments) || 0,
      start_date: cancelStartDate,
      end_date: cancelEndDate,
      refund_date: effectDate,
      manual_factor: refundRule === "manual_factor" ? Number(refundManualPct) / 100 : undefined,
    });
  }, [isRestituicao, refundRule, refundManualPct, cancelTotalInstallments, cancelPaidInstallments, cancelStartDate, cancelEndDate, effectDate, policy]);

  const reset = () => {
    setReason(""); setEndorsementNumber(""); setPremiumDelta(0); setCommissionDelta(0);
    setValue(0); setDocumentUrl(""); setNotes(""); setCancelFrom(1);
    setCancelTotalInstallments(policy?.installments_count || 12);
    setCancelPaidInstallments(0);
    setCancelStartDate(policy?.start_date?.slice(0, 10) || "");
    setCancelEndDate(policy?.end_date?.slice(0, 10) || "");
    setCancelRule("auto");
    setCancelManualFactorPct(50);
    setRefundRule("pro_rata_restante");
    setRefundManualPct(50);
    setDocumentName("");
  };

  const close = (v) => { if (!v) reset(); onOpenChange(v); };

  // Upload do documento de cancelamento (PDF ou imagem) — armazenamento privado.
  const handleDocUpload = async (e) => {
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

  const handleSave = async (e) => {
    e.preventDefault();
    if (isCancel && !reason) { alert("Informe o motivo do cancelamento."); return; }
    setSaving(true);
    try {
      const recordDate = new Date().toISOString().slice(0, 10);
      const direction = meta.direction;
      let pDelta = 0, cDelta = 0, amount = 0;
      if (isEndosso) {
        pDelta = direction === "positivo" ? Math.abs(Number(premiumDelta)) : -Math.abs(Number(premiumDelta));
        cDelta = direction === "positivo" ? Math.abs(Number(commissionDelta)) : -Math.abs(Number(commissionDelta));
        amount = Math.abs(Number(premiumDelta));
      } else if (isCancel) {
        // Deltas provêm da regra de cancelamento (cancellationCalc.js) — sempre
        // algébricos (negativos). `cancelResult` é estável durante o submit.
        if (cancelResult) {
          pDelta = cancelResult.premium_delta;
          cDelta = cancelResult.commission_delta;
          amount = Math.abs(cancelResult.premium_delta) || Math.abs(cancelResult.commission_delta);
          setCancelFrom(cancelResult.cancel_from_installment);
        }
      } else if (isRestituicao) {
        // Restituição proporcional: prêmio devolvido ao segurado e comissão
        // estornada do vendedor responsável (refundCalc.js).
        if (refundResult) {
          pDelta = refundResult.premium_delta;
          cDelta = refundResult.commission_delta;
          amount = refundResult.premium_refund;
        }
      } else if (isEstorno) {
        cDelta = -Math.abs(Number(value));
        amount = Math.abs(Number(value));
      } else {
        amount = Math.abs(Number(value) || Number(commissionDelta));
      }

      // Processo aberto dentro da apólice para esta movimentação.
      const existing = await base44.entities.PolicyMovement.filter({ policy_id: policy.id }).catch(() => []);
      const movement = {
        policy_id: policy.id,
        policy_number: policy.policy_number || "",
        quote_id: policy.quote_id || "",
        process_number: policy.process_number || "",
        endorsement_process_number: nextEndorsementProcessNumber(existing),
        type,
        endorsement_number: endorsementNumber || "",
        record_date: recordDate,
        effect_date: effectDate,
        reason,
        premium_delta: round(pDelta),
        commission_delta: round(cDelta),
        amount: round(amount),
        cancel_total_installments: isCancel ? (cancelResult?.total_installments || 0) : undefined,
        cancel_paid_installments: isCancel ? (cancelResult?.paid_installments || 0) : undefined,
        commission_retained: isCancel ? round(cancelResult?.commission_retained || 0) : undefined,
        commission_returned: isCancel ? round(cancelResult?.commission_returned_to_insurer || 0) : undefined,
        direction,
        document_url: documentUrl,
        notes,
        user_email: user?.email || "",
        user_name: user ? getUserDisplayName(user) : "",
        client_name: policy.client_name || "",
        insurer: policy.insurer || "",
        insurance_line: policy.insurance_line || "",
        reseller_id: policy.reseller_id || "",
        salesperson_email: policy.salesperson_email || "",
        salesperson_name: policy.salesperson_name || "",
        is_canceled: false
      };
      await base44.entities.PolicyMovement.create(movement);
      await logChange({ user, entityType: "policy", entityId: policy.id, recordLabel: policy.policy_number || policy.id, action: "create", newData: { movement_type: type, ...movement } });

      // Cancelamento: marca parcelas futuras como canceladas na agenda.
      if (isCancel) {
        const sched = await base44.entities.PolicyCommissionSchedule.filter({ policy_id: policy.id });
        for (const p of sched) {
          if (p.installment_number >= Number(cancelResult?.cancel_from_installment || cancelFrom) && !["recebida", "parcialmente_recebida"].includes(p.status)) {
            await base44.entities.PolicyCommissionSchedule.update(p.id, { status: "cancelada", notes: `Cancelada por ${type} em ${recordDate}` });
          }
        }
        // Atualiza status da apólice
        await updatePolicyRecord(policy, { status: "cancelled" });
        await logChange({ user, entityType: "policy", entityId: policy.id, recordLabel: policy.policy_number || policy.id, action: "update", oldData: { status: policy.status }, newData: { status: "cancelled", cancel_from_installment: Number(cancelResult?.cancel_from_installment || cancelFrom) } });
      }

      if (isEstorno) {
        // Estorno cria também um lançamento de conciliação (estorno) aprovado,
        // reduzindo a comissão realizada sem apagar pagamentos anteriores.
        await base44.entities.CommissionConciliation.create({
          policy_id: policy.id,
          policy_number: policy.policy_number || "",
          insurer: policy.insurer || "",
          client_name: policy.client_name || "",
          competence: effectDate.slice(0, 7),
          expected_date: effectDate,
          credit_date: effectDate,
          value: round(Math.abs(Number(value))),
          type: "estorno",
          origin: "manual",
          status: "aprovado",
          approved: true,
          approved_by_email: user?.email || "",
          approved_at: new Date().toISOString(),
          reseller_id: policy.reseller_id || "",
          salesperson_email: policy.salesperson_email || "",
          salesperson_name: policy.salesperson_name || "",
          user_email: user?.email || "",
          user_name: user ? getUserDisplayName(user) : "",
          notes: reason || "Estorno registrado"
        });
      }

      await base44.entities.Notification.create({
        user_email: policy.salesperson_email || "",
        type: "commission",
        title: `Movimentação na apólice ${policy.policy_number || ""}`,
        message: `${meta.label} registrada em ${recordDate}.`,
        link: `/gestao-apolices/${policy.id}`,
        reseller_id: policy.reseller_id || ""
      }).catch(() => {});

      close(false);
      if (onSaved) onSaved();
    } catch (err) {
      alert("Erro ao registrar movimentação: " + (err?.message || err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md bg-card border-border max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-heading">{meta.label || "Registrar movimentação"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSave} className="space-y-3">
          <p className="text-xs text-muted-foreground">Apólice: <span className="font-medium text-foreground">{policy?.policy_number || "—"}</span> · {policy?.client_name || ""}</p>
          {isEndosso && (
            <>
              <div>
                <Label className="text-xs">Número do endosso</Label>
                <Input value={endorsementNumber} onChange={(e) => setEndorsementNumber(e.target.value)} className="bg-muted/50" placeholder="Ex: 01/2026" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Δ Prêmio (R$)</Label>
                  <CurrencyInput value={premiumDelta} onChange={(v) => setPremiumDelta(v)} className="bg-muted/50" />
                </div>
                <div>
                  <Label className="text-xs">Δ Comissão (R$)</Label>
                  <CurrencyInput value={commissionDelta} onChange={(v) => setCommissionDelta(v)} className="bg-muted/50" />
                </div>
              </div>
            </>
          )}
          {isRestituicao && (
            <div className="space-y-3 border border-border rounded-md p-3 bg-muted/20">
              <p className="text-xs font-medium text-foreground">Restituição proporcional de prêmio</p>
              <div>
                <Label className="text-xs">Número do endosso</Label>
                <Input value={endorsementNumber} onChange={(e) => setEndorsementNumber(e.target.value)} className="bg-muted/50" placeholder="Ex: 01/2026" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Início da vigência</Label>
                  <Input type="date" value={cancelStartDate} onChange={(e) => setCancelStartDate(e.target.value)} className="bg-muted/50" />
                </div>
                <div>
                  <Label className="text-xs">Fim da vigência</Label>
                  <Input type="date" value={cancelEndDate} onChange={(e) => setCancelEndDate(e.target.value)} className="bg-muted/50" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Regra de cálculo</Label>
                  <Select value={refundRule} onValueChange={setRefundRule}>
                    <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pro_rata_restante">Período restante (proporcional)</SelectItem>
                      <SelectItem value="pro_rata_parcela">Prorrata por parcelas</SelectItem>
                      <SelectItem value="manual_factor">Fator manual (%)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {refundRule === "manual_factor" && (
                  <div>
                    <Label className="text-xs">% restituído</Label>
                    <Input type="number" min="0" max="100" value={refundManualPct} onChange={(e) => setRefundManualPct(e.target.value)} className="bg-muted/50" />
                  </div>
                )}
              </div>
              {refundRule === "pro_rata_parcela" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Total de parcelas</Label>
                    <Input type="number" min="1" value={cancelTotalInstallments} onChange={(e) => setCancelTotalInstallments(e.target.value)} className="bg-muted/50" />
                  </div>
                  <div>
                    <Label className="text-xs">Parcelas pagas</Label>
                    <Input type="number" min="0" max={cancelTotalInstallments || 1} value={cancelPaidInstallments} onChange={(e) => setCancelPaidInstallments(e.target.value)} className="bg-muted/50" />
                  </div>
                </div>
              )}
              {refundResult && (
                <div className="text-xs space-y-1.5 bg-background/60 border border-border/60 rounded p-2.5">
                  <div className="font-medium text-foreground mb-1.5">Resumo da restituição</div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                    <div>Vigência: <span className="font-medium text-foreground">{refundResult.total_days} dias</span></div>
                    <div>Restantes: <span className="font-medium text-foreground">{refundResult.remaining_days} dias</span></div>
                    <div>Fator restituído: <span className="font-medium text-foreground">{refundResult.factor_pct}%</span></div>
                    <div>Prêmio restituído: <span className="font-medium text-foreground">{fmtBRL(refundResult.premium_refund)}</span></div>
                    {isMaster && (
                      <div className="col-span-2">Comissão a devolver — <span className="font-medium text-foreground">{policy?.salesperson_name || policy?.salesperson_email || "vendedor"}</span>: <span className="font-medium text-destructive">{fmtBRL(refundResult.commission_refund)}</span></div>
                    )}
                    <div className="text-muted-foreground">Δ Prêmio: <span className="font-medium text-destructive">{fmtBRL(refundResult.premium_delta)}</span></div>
                    {isMaster && <div className="text-muted-foreground">Δ Comissão: <span className="font-medium text-destructive">{fmtBRL(refundResult.commission_delta)}</span></div>}
                  </div>
                </div>
              )}
            </div>
          )}
          {isCancel && (
            <div className="space-y-3 border border-border rounded-md p-3 bg-muted/20">
              <p className="text-xs font-medium text-foreground">Parâmetros do fechamento</p>
              <div className={isMaster ? "grid grid-cols-2 gap-3" : "space-y-3"}>
                {isMaster && (
                  <div>
                    <Label className="text-xs">Total de parcelas</Label>
                    <Input type="number" min="1" max="36" value={cancelTotalInstallments} onChange={(e) => setCancelTotalInstallments(e.target.value)} className="bg-muted/50" />
                  </div>
                )}
                <div>
                  <Label className="text-xs">Parcelas pagas</Label>
                  <Input type="number" min="0" max={cancelTotalInstallments || 1} value={cancelPaidInstallments} onChange={(e) => setCancelPaidInstallments(e.target.value)} className="bg-muted/50" />
                </div>
                {isMaster && (
                  <div>
                    <Label className="text-xs">Início da vigência</Label>
                    <Input type="date" value={cancelStartDate} onChange={(e) => setCancelStartDate(e.target.value)} className="bg-muted/50" />
                  </div>
                )}
                {isMaster && (
                  <div>
                    <Label className="text-xs">Fim da vigência</Label>
                    <Input type="date" value={cancelEndDate} onChange={(e) => setCancelEndDate(e.target.value)} className="bg-muted/50" />
                  </div>
                )}
              </div>
              {isMaster && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs">Regra de retenção</Label>
                      <Select value={cancelRule} onValueChange={setCancelRule}>
                        <SelectTrigger className="bg-muted/50"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">Automática (padrão)</SelectItem>
                          <SelectItem value="pro_rata_temporal">Prorrata temporária (vigência)</SelectItem>
                          <SelectItem value="pro_rata_parcela">Prorrata por parcelas (pago)</SelectItem>
                          <SelectItem value="manual_factor">Fator manual (%)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {cancelRule === "manual_factor" && (
                      <div>
                        <Label className="text-xs">Fator de retenção (%)</Label>
                        <Input type="number" min="0" max="100" value={cancelManualFactorPct} onChange={(e) => setCancelManualFactorPct(e.target.value)} className="bg-muted/50" />
                      </div>
                    )}
                  </div>
                  {cancelResult && (
                    <div className="text-xs space-y-1.5 bg-background/60 border border-border/60 rounded p-2.5">
                      <div className="font-medium text-foreground mb-1.5">Resumo do cancelamento</div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1">
                        <div>Prêmio total: <span className="font-medium text-foreground">{fmtBRL(cancelResult.total_premium)}</span></div>
                        <div>Parcela unitária: <span className="font-medium text-foreground">{fmtBRL(cancelResult.parcela)}</span></div>
                        <div>Total pago: <span className="font-medium text-foreground">{fmtBRL(cancelResult.paid_amount)}</span></div>
                        <div>Fator de retenção: <span className="font-medium text-foreground">{cancelResult.summary.fator_retencao}</span></div>
                        <div>Prêmio retido (seguradora): <span className="font-medium text-foreground">{cancelResult.summary.retido_seguradora}</span></div>
                        <div>Devolvido ao segurado: <span className="font-medium text-foreground">{cancelResult.summary.devolvido_segurado}</span></div>
                        <div>Comissão retida (corretor): <span className="font-medium text-foreground">{cancelResult.summary.comissao_retencao}</span></div>
                        <div>Comissão a cancelar: <span className="font-medium text-destructive">{cancelResult.summary.comissao_devolucao}</span></div>
                        <div className="text-muted-foreground">Δ Prêmio: <span className="font-medium text-destructive">{fmtBRL(cancelResult.premium_delta)}</span></div>
                        <div className="text-muted-foreground">Δ Comissão: <span className="font-medium text-destructive">{fmtBRL(cancelResult.commission_delta)}</span></div>
                        <div className="col-span-2 text-muted-foreground">Parcelas a cancelar (agenda): a partir de <span className="font-medium text-foreground">{cancelResult.cancel_from_installment}</span> · {cancelResult.future_installments_cancelled} restante{cancelResult.future_installments_cancelled === 1 ? "" : "s"}</div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          {isEstorno && (
            <div>
              <Label className="text-xs">Valor estornado (R$) *</Label>
              <CurrencyInput required value={value} onChange={(v) => setValue(v)} className="bg-muted/50" placeholder="R$ 0,00" />
            </div>
          )}
          <div>
            <Label className="text-xs">{isCancel ? "Data do cancelamento" : isRestituicao ? "Data da restituição" : "Data do efeito"}</Label>
            <Input type="date" required value={effectDate} onChange={(e) => setEffectDate(e.target.value)} className="bg-muted/50" />
          </div>
          <div>
            <Label className="text-xs">{isCancel ? "Motivo do cancelamento" : "Motivo"}</Label>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} className="bg-muted/50" placeholder={isCancel ? "Motivo do cancelamento" : "Motivo da movimentação"} />
          </div>
          {isCancel ? (
            <div>
              <Label className="text-xs">Apólice cancelada — PDF ou imagem</Label>
              {documentUrl ? (
                <div className="flex items-center justify-between text-xs bg-muted/30 rounded-md px-2 py-1.5">
                  <span className="truncate text-foreground" title={documentName}>{documentName || "Documento anexado"}</span>
                  <button type="button" onClick={() => { setDocumentUrl(""); setDocumentName(""); }} className="text-muted-foreground hover:text-destructive">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center gap-2 p-3 rounded-lg border border-dashed border-border cursor-pointer hover:border-primary/40 transition-colors">
                  <Paperclip className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{uploading ? "Enviando..." : "Anexar PDF ou imagem"}</span>
                  <input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={handleDocUpload} disabled={uploading} />
                  {uploading && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary ml-auto" />}
                </label>
              )}
            </div>
          ) : (
            <div>
              <Label className="text-xs">Documento (URL)</Label>
              <Input value={documentUrl} onChange={(e) => setDocumentUrl(e.target.value)} className="bg-muted/50" placeholder="https://..." />
            </div>
          )}
          <div>
            <Label className="text-xs">Observações</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="bg-muted/50" rows={2} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => close(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving || uploading} className="bg-primary text-primary-foreground">{saving ? "Salvando..." : "Registrar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}