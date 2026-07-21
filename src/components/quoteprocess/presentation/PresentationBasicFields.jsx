import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function PresentationBasicFields({ form, set }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs">Nome do Segurado</Label><Input value={form.insured_name} onChange={(e) => set("insured_name", e.target.value)} className="bg-muted/50" /></div>
        <div><Label className="text-xs">CPF/CNPJ do Segurado</Label><Input value={form.insured_document} onChange={(e) => set("insured_document", e.target.value)} className="bg-muted/50" /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs">Tipo de Seguro</Label><Input value={form.insurance_type} onChange={(e) => set("insurance_type", e.target.value)} className="bg-muted/50" /></div>
        <div><Label className="text-xs">Ramo</Label><Input value={form.branch} onChange={(e) => set("branch", e.target.value)} className="bg-muted/50" /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs">Seguradora</Label><Input value={form.insurer} onChange={(e) => set("insurer", e.target.value)} className="bg-muted/50" /></div>
        <div><Label className="text-xs">Produto</Label><Input value={form.product} onChange={(e) => set("product", e.target.value)} className="bg-muted/50" /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs">Nº da Proposta</Label><Input value={form.proposal_number} onChange={(e) => set("proposal_number", e.target.value)} className="bg-muted/50" /></div>
        <div><Label className="text-xs">Validade da Cotação</Label><Input type="date" value={form.validity_date} onChange={(e) => set("validity_date", e.target.value)} className="bg-muted/50" /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs">Valor do Seguro</Label><Input value={form.premium_value} onChange={(e) => set("premium_value", e.target.value)} className="bg-muted/50" placeholder="Ex: R$ 12.500,00" /></div>
        <div><Label className="text-xs">Forma de Pagamento</Label><Input value={form.payment_method} onChange={(e) => set("payment_method", e.target.value)} className="bg-muted/50" placeholder="Ex: Boleto em 4x" /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs">Data da Apresentação</Label><Input type="date" value={form.presentation_date} onChange={(e) => set("presentation_date", e.target.value)} className="bg-muted/50" /></div>
        <div><Label className="text-xs">Vendedor Responsável</Label><Input value={form.salesperson_name} onChange={(e) => set("salesperson_name", e.target.value)} className="bg-muted/50" /></div>
      </div>
      <div><Label className="text-xs">Revenda ou Canal</Label><Input value={form.reseller_name} onChange={(e) => set("reseller_name", e.target.value)} className="bg-muted/50" /></div>
      <div><Label className="text-xs">Observações Gerais / Próximos Passos</Label><Textarea rows={3} value={form.general_notes} onChange={(e) => set("general_notes", e.target.value)} className="bg-muted/50" /></div>
      <div><Label className="text-xs">Aviso Técnico (edição pontual desta apresentação)</Label><Textarea rows={3} value={form.technical_notice} onChange={(e) => set("technical_notice", e.target.value)} className="bg-muted/50" /></div>
    </div>
  );
}