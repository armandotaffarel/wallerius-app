import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { base44 } from "@/api/base44Client";
import { UserRound, FileStack, Users } from "lucide-react";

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

function SelectField({ label, value, onChange, placeholder = "Selecionar", options }) {
  return (
    <div>
      <Label className="text-muted-foreground text-[11px]">{label}</Label>
      <Select value={value || undefined} onValueChange={onChange}>
        <SelectTrigger className="bg-background h-9 text-sm mt-1">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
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

const TIPO_OPTIONS = [
  { value: "NOV", label: "Novo" },
  { value: "REN", label: "Renovação" },
];

export default function PresentationBasicFields({ form, set }) {
  const [ramos, setRamos] = useState([]);

  // Ramos conectados ao sistema (mesma fonte da cotação — InsuranceLine ativos)
  useEffect(() => {
    base44.entities.InsuranceLine.filter({ active: true }, "name", 100).then((list) => {
      setRamos((list || []).map((l) => ({ value: l.name, label: l.name })));
    });
  }, []);

  const field = (label, k, props = {}) => (
    <Field label={label} value={form[k]} onChange={(e) => set(k, e.target.value)} {...props} />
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

      <Section icon={FileStack} title="Identificação da Apresentação" subtitle="Ramo e tipo conectados ao sistema">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SelectField
            label="Ramo"
            value={form.branch}
            onChange={(v) => set("branch", v)}
            options={ramos}
            placeholder={ramos.length ? "Selecionar ramo" : "Nenhum ramo cadastrado"}
          />
          <SelectField
            label="Tipo de Seguro"
            value={form.proposal_type}
            onChange={(v) => set("proposal_type", v)}
            options={TIPO_OPTIONS}
            placeholder="Novo ou Renovação"
          />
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
    </div>
  );
}