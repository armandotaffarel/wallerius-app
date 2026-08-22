import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserRound, FileStack, Users, Briefcase } from "lucide-react";

function Section({ icon: Icon, title, subtitle, children }) {
  return (
    <section className="bg-card border border-border rounded-xl shadow-soft overflow-hidden">
      <header className="flex items-center gap-2.5 px-4 py-3 border-b border-border bg-gradient-to-r from-primary/5 to-transparent">
        <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <Icon className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <p className="text-sm font-heading font-semibold text-foreground">{title}</p>
          {subtitle && <p className="text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

export default function PresentationBasicFields({ form, set }) {
  const F = ({ label, k, type = "text", placeholder, col2, emphasis }) => (
    <div className={col2 ? "col-span-2" : ""}>
      <Label className={`${emphasis ? "text-foreground font-medium" : "text-muted-foreground"} text-[11px]`}>{label}</Label>
      <Input
        type={type}
        value={form[k] || ""}
        onChange={(e) => set(k, e.target.value)}
        placeholder={placeholder}
        className={`bg-background ${emphasis ? "h-10 text-sm font-medium" : "h-9 text-sm"} mt-1`}
      />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Manchete / título destacado */}
      <section className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border border-primary/20 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[10px] uppercase tracking-[0.16em] text-primary font-semibold">Manchete da Proposta</span>
        </div>
        <div className="grid grid-cols-1 gap-3">
          <F label="Título Principal" k="title" placeholder="Ex: Proteção que acompanha o seu negócio" col2 emphasis />
          <F label="Subtítulo" k="subtitle" placeholder="Ex: em todos os caminhos." col2 emphasis />
        </div>
      </section>

      <Section icon={UserRound} title="Identificação do Cliente" subtitle="Dados do segurado que constarão no PDF">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <F label="Nome / Razão Social" k="insured_name" col2 />
          <F label="CPF / CNPJ" k="insured_document" placeholder="000.000.000-00" />
          <F label="Telefone" k="insured_phone" placeholder="(00) 00000-0000" />
          <F label="E-mail" k="insured_email" placeholder="email@exemplo.com" />
          <F label="Endereço" k="insured_address" col2 />
          <F label="Cidade / Estado" k="insured_city" placeholder="Cidade, UF" />
          <F label="CEP" k="insured_cep" placeholder="00000-000" />
        </div>
      </Section>

      <Section icon={FileStack} title="Identificação da Apresentação" subtitle="Metadados do documento comercial">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <F label="Ramo" k="branch" />
          <F label="Tipo de Seguro" k="insurance_type" />
          <F label="Número do Processo" k="process_number" />
          <F label="Data da Apresentação" k="presentation_date" type="date" />
          <F label="Validade da Cotação" k="validity_date" type="date" />
          <F label="Início da Vigência" k="coverage_start" type="date" />
          <F label="Fim da Vigência" k="coverage_end" type="date" />
        </div>
      </Section>

      <Section icon={Users} title="Responsáveis" subtitle="Equipe envolvida nesta apresentação">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <F label="Vendedor Responsável" k="salesperson_name" />
          <F label="Operador" k="operator_name" />
          <F label="Preposto" k="preposto_name" />
          <F label="Revenda / Canal" k="reseller_name" />
        </div>
      </Section>

      <Section icon={Briefcase} title="Informações Comerciais" subtitle="Resumo financeiro da proposta principal">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <F label="Seguradora Principal" k="insurer" />
          <F label="Produto" k="product" />
          <F label="Número da Proposta" k="proposal_number" />
          <F label="Prêmio Total" k="premium_value" placeholder="R$ 0,00" />
          <F label="Forma de Pagamento Principal" k="payment_method" placeholder="Ex: 10x de R$ 479,91 sem juros" col2 />
        </div>
      </Section>
    </div>
  );
}