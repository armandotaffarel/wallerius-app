import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ClientDataStep({ form, set, showProperty }) {
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-foreground">Dados do Cliente</h3>
      <div>
        <Label className="text-xs">Nome / Razão Social *</Label>
        <Input required value={form.client_name} onChange={e => set("client_name", e.target.value)} className="bg-muted/50" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs">CPF / CNPJ *</Label><Input required value={form.client_cpf_cnpj} onChange={e => set("client_cpf_cnpj", e.target.value)} className="bg-muted/50" /></div>
        <div><Label className="text-xs">Telefone / WhatsApp</Label><Input value={form.client_phone} onChange={e => set("client_phone", e.target.value)} className="bg-muted/50" /></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><Label className="text-xs">Estado (UF) *</Label><Input required value={form.state} onChange={e => set("state", e.target.value)} className="bg-muted/50" placeholder="GO" /></div>
        <div><Label className="text-xs">Município</Label><Input value={form.city} onChange={e => set("city", e.target.value)} className="bg-muted/50" /></div>
      </div>
      {showProperty && (
        <div><Label className="text-xs">Nome da Propriedade</Label><Input value={form.property_name} onChange={e => set("property_name", e.target.value)} className="bg-muted/50" /></div>
      )}
    </div>
  );
}