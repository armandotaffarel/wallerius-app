import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UserRound, FileStack, Users, Briefcase } from "lucide-react";

// Componente de campo no escopo do módulo — identidade estável para não
// remontar (e perder o foco) a cada tecla digitada.
function Field({ label, value, onChange, type = "text", placeholder, col2, emphasis }) {
  return (
    <div className={col2 ? "col-span-2" : ""}>
      <Label className={`${emphasis ? "text-foreground font-medium" : "text-muted-foreground"} text-[11px]`}>{label}</Label>
      <Input
        type={type}
        value={value || ""}
        onChange={onChange}
        placeholder={placeholder}
        className={`bg-background ${emphasis ? "h-10 text-sm font-medium" : "h-9 text-sm"} mt-1`}
      />
    </div>
  );
}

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
  const field = (label, k, props = {}) => (
    <Field
      label={label}
      value={form[k]}
      onChange={(e) => set(k, e.target.value)}
      {...props}
    />
  );

  return (
    <div className="space-y-5">
      {/* Manchete / título destacado */}
      <section className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent border border-primary/20 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-[10px] uppercase tracking-[0.16em] text-primary font-semibold">Manchete da Proposta</span>
        </div>
        <div className="grid grid-cols-1 gap-3">
          {field("Título Principal", "title", { placeholder: "Ex: Proteção que acompanha o seu negócio", col2: true, emphasis: true })}
          {field("Subtítulo", "subtitle", { placeholder: "Ex: em todos os caminhos.", col2: true, emphasis: true })}
        </div>
      </section>

      <Section icon={UserRound} title="Identificação do Cliente" subtitle="Dados do segurado que constarão no PDF">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {field("Nome / Razão Social", "insured_name", { col2: true })}
          {field("CPF / CNPJ", "insured_document", { placeholder: "000.000.000-00" })}
          {field("Telefone", "insured_phone", { placeholder: "(00) 00000-0000" })}
          {field("E-mail", "insured_email", { placeholder: "email@exemplo.com" })}
          {field("Endereço", "insured_address", { col2: true })}
          {field("Cidade / Estado", "insured_city", { placeholder: "Cidade, UF" })}
          {field("CEP", "insured_cep", { placeholder: "00000-000" })}
        </div>
      </Section>

      <Section icon={FileStack} title="Identificação da Apresentação" subtitle="Metadados do documento comercial">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {field("Ramo", "branch")}
          {field("Tipo de Seguro", "insurance_type")}
          {field("Número do Processo", "process_number")}
          {field("Data da Apresentação", "presentation_date", { type: "date" })}
          {field("Validade da Cotação", "validity_date", { type: "date" })}
          {field("Início da Vigência", "coverage_start", { type: "date" })}
          {field("Fim da Vigência", "coverage_end", { type: "date" })}
        </div>
      </Section>

      <Section icon={Users} title="Responsáveis" subtitle="Equipe envolvida nesta apresentação">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {field("Vendedor Responsável", "salesperson_name")}
          {field("Operador", "operator_name")}
          {field("Preposto", "preposto_name")}
          {field("Revenda / Canal", "reseller_name")}
        </div>
      </Section>

      <Section icon={Briefcase} title="Informações Comerciais" subtitle="Resumo financeiro da proposta principal">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {field("Seguradora Principal", "insurer")}
          {field("Produto", "product")}
          {field("Número da Proposta", "proposal_number")}
          {field("Prêmio Total", "premium_value", { placeholder: "R$ 0,00" })}
          {field("Forma de Pagamento Principal", "payment_method", { placeholder: "Ex: 10x de R$ 479,91 sem juros", col2: true })}
        </div>
      </Section>
    </div>
  );
}