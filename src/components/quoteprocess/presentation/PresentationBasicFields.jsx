import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function PresentationBasicFields({ form, set }) {
  const F = ({ label, k, type = "text", placeholder, col2 }) => (
    <div className={col2 ? "col-span-2" : ""}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        type={type}
        value={form[k] || ""}
        onChange={(e) => set(k, e.target.value)}
        placeholder={placeholder}
        className="bg-background h-8 text-sm mt-0.5"
      />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* IDENTIFICAÇÃO DO CLIENTE */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-2">Identificação do Cliente</p>
        <div className="grid grid-cols-2 gap-2">
          <F label="Nome / Razão Social" k="insured_name" />
          <F label="CPF / CNPJ" k="insured_document" placeholder="000.000.000-00" />
          <F label="Telefone" k="insured_phone" placeholder="(00) 00000-0000" />
          <F label="E-mail" k="insured_email" placeholder="email@exemplo.com" />
          <F label="Endereço" k="insured_address" />
          <F label="Cidade / Estado" k="insured_city" placeholder="Cidade, UF" />
          <F label="CEP" k="insured_cep" placeholder="00000-000" />
        </div>
      </div>

      {/* IDENTIFICAÇÃO DA APRESENTAÇÃO */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-2">Identificação da Apresentação</p>
        <div className="grid grid-cols-2 gap-2">
          <F label="Título Principal" k="title" placeholder="Ex: Proteção que acompanha o seu negócio" />
          <F label="Subtítulo" k="subtitle" placeholder="Ex: em todos os caminhos." />
          <F label="Ramo" k="branch" />
          <F label="Tipo de Seguro" k="insurance_type" />
          <F label="Número do Processo" k="process_number" />
          <F label="Data da Apresentação" k="presentation_date" type="date" />
          <F label="Validade da Cotação" k="validity_date" type="date" />
          <F label="Início da Vigência" k="coverage_start" type="date" />
          <F label="Fim da Vigência" k="coverage_end" type="date" />
        </div>
      </div>

      {/* RESPONSÁVEIS */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-2">Responsáveis</p>
        <div className="grid grid-cols-2 gap-2">
          <F label="Vendedor Responsável" k="salesperson_name" />
          <F label="Operador" k="operator_name" />
          <F label="Preposto" k="preposto_name" />
          <F label="Revenda / Canal" k="reseller_name" />
        </div>
      </div>

      {/* INFORMAÇÕES COMERCIAIS */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-2">Informações Comerciais</p>
        <div className="grid grid-cols-2 gap-2">
          <F label="Seguradora Principal" k="insurer" />
          <F label="Produto" k="product" />
          <F label="Número da Proposta" k="proposal_number" />
          <F label="Prêmio Total" k="premium_value" placeholder="R$ 0,00" />
          <F label="Forma de Pagamento Principal" k="payment_method" placeholder="Ex: 10x de R$ 479,91 sem juros" />
        </div>
      </div>
    </div>
  );
}