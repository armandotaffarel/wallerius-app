import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";
import { base44 } from "@/api/base44Client";

export default function ClosingRegistrationDialog({ quote, open, onOpenChange, onSubmit }) {
  const [clientName, setClientName] = useState(quote?.client_name || "");
  const [insuredEmail, setInsuredEmail] = useState(quote?.insured_email || "");
  const [insuredPhone, setInsuredPhone] = useState(quote?.insured_phone || "");
  const [paymentMethod, setPaymentMethod] = useState(quote?.payment_method || "");
  const [installmentsCount, setInstallmentsCount] = useState(quote?.installments_count || "");
  const [type, setType] = useState(quote?.type || "");
  const [insurer, setInsurer] = useState(quote?.closed_insurer || quote?.insurer || "");
  const [netPremium, setNetPremium] = useState(quote?.net_premium || 0);
  const [totalPremium, setTotalPremium] = useState(quote?.total_premium || 0);
  const [commissionRate, setCommissionRate] = useState(quote?.commission_rate_worked || "");
  const [saving, setSaving] = useState(false);
  const [insuranceLines, setInsuranceLines] = useState([]);
  const [insurers, setInsurers] = useState([]);

  useEffect(() => {
    base44.entities.InsuranceLine.filter({ active: true }, "name").then(setInsuranceLines);
    base44.entities.Insurer.filter({ active: true }, "name").then(setInsurers);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const rate = parseFloat(commissionRate);
    if (!clientName || !netPremium || !totalPremium || !rate) {
      alert("Preencha nome do segurado, prêmio líquido, prêmio total e comissão (%).");
      return;
    }
    setSaving(true);
    await onSubmit({
      client_name: clientName,
      insured_email: insuredEmail,
      insured_phone: insuredPhone,
      payment_method: paymentMethod,
      installments_count: installmentsCount ? parseInt(installmentsCount, 10) : null,
      type,
      insurer,
      net_premium: netPremium,
      total_premium: totalPremium,
      commission_rate: rate,
    });
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar Fechamento — Processo nº {quote?.process_number}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <Label className="text-xs">Nome Completo do Segurado *</Label>
            <Input value={clientName} onChange={(e) => setClientName(e.target.value)} required />
          </div>
          <div>
            <Label className="text-xs">E-mail do Segurado</Label>
            <Input type="email" value={insuredEmail} onChange={(e) => setInsuredEmail(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Telefone</Label>
            <Input value={insuredPhone} onChange={(e) => setInsuredPhone(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Forma de Pagamento</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger><SelectValue placeholder="Selecionar" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="cartao">Cartão</SelectItem>
                <SelectItem value="boleto">Boleto</SelectItem>
                <SelectItem value="debito">Débito em Conta</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Parcelamento (nº de vezes)</Label>
            <Input type="number" min="1" value={installmentsCount} onChange={(e) => setInstallmentsCount(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Ramo do Seguro</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue placeholder="Selecionar ramo" /></SelectTrigger>
              <SelectContent>
                {insuranceLines.map((l) => <SelectItem key={l.id} value={l.name}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Seguradora</Label>
            <Select value={insurer} onValueChange={setInsurer}>
              <SelectTrigger><SelectValue placeholder="Selecionar seguradora" /></SelectTrigger>
              <SelectContent>
                {insurers.map((i) => <SelectItem key={i.id} value={i.name}>{i.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Prêmio Líquido (R$) *</Label>
            <CurrencyInput value={netPremium} onChange={setNetPremium} />
          </div>
          <div>
            <Label className="text-xs">Prêmio Total (R$) *</Label>
            <CurrencyInput value={totalPremium} onChange={setTotalPremium} />
          </div>
          <div>
            <Label className="text-xs">Comissão (%) *</Label>
            <Input type="number" step="0.01" value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} placeholder="Ex: 10" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving} className="bg-primary text-primary-foreground">
              {saving ? "Salvando..." : "Registrar Fechamento"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}