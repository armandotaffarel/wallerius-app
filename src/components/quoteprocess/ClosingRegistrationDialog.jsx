import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import CurrencyInput from "@/components/shared/CurrencyInput";

export default function ClosingRegistrationDialog({ quote, open, onOpenChange, onSubmit }) {
  const [clientName, setClientName] = useState(quote?.client_name || "");
  const [insuredEmail, setInsuredEmail] = useState(quote?.insured_email || "");
  const [insuredPhone, setInsuredPhone] = useState(quote?.insured_phone || "");
  const [paymentMethod, setPaymentMethod] = useState(quote?.payment_method || "");
  const [type, setType] = useState(quote?.type || "");
  const [insurer, setInsurer] = useState(quote?.closed_insurer || quote?.insurer || "");
  const [netPremium, setNetPremium] = useState(quote?.net_premium || 0);
  const [totalPremium, setTotalPremium] = useState(quote?.total_premium || 0);
  const [commission, setCommission] = useState(quote?.worked_commission || 0);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!clientName || !netPremium || !totalPremium || !commission) {
      alert("Preencha nome do segurado, prêmio líquido, prêmio total e comissão.");
      return;
    }
    setSaving(true);
    await onSubmit({
      client_name: clientName,
      insured_email: insuredEmail,
      insured_phone: insuredPhone,
      payment_method: paymentMethod,
      type,
      insurer,
      net_premium: netPremium,
      total_premium: totalPremium,
      worked_commission: commission,
    });
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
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
            <Label className="text-xs">Ramo do Seguro</Label>
            <Input value={type} onChange={(e) => setType(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Seguradora</Label>
            <Input value={insurer} onChange={(e) => setInsurer(e.target.value)} />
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
            <Label className="text-xs">Comissão (R$) *</Label>
            <CurrencyInput value={commission} onChange={setCommission} />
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