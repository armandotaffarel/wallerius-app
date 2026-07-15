import { FileText } from "lucide-react";
import { getCategory } from "@/lib/quoteBranchConfig";

const Field = ({ label, value }) =>
  value ? (
    <div>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground">{value}</p>
    </div>
  ) : null;

export default function RegistrationSummary({ quote }) {
  const d = quote.details || {};
  const category = getCategory(quote.type);
  const documents = d.documents || [];

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-4">
      <h3 className="text-sm font-heading font-semibold">Dados do Cadastro</h3>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Field label="Ramo" value={quote.type} />
        <Field label="Cliente" value={quote.client_name} />
        <Field label="CPF/CNPJ" value={d.client_cpf_cnpj} />
        <Field label="Telefone" value={d.client_phone} />
        <Field label="Estado" value={d.state} />
        <Field label="Município" value={d.city} />
        <Field label="Propriedade" value={d.property_name} />
      </div>

      {category === "rural" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-3 border-t border-border">
          <Field label="Cultura" value={d.culture} />
          <Field label="Modalidade" value={d.modality} />
          <Field label="Área Segurada (ha)" value={d.area_ha} />
          <Field label="Produtividade (sc/ha)" value={d.productivity} />
          <Field label="Preço da Saca (R$)" value={d.price_per_bag} />
          <Field label="Safra" value={d.harvest} />
          <Field label="Nível de Cobertura" value={d.coverage_level ? `${d.coverage_level}%` : ""} />
          <Field label="Franquia" value={d.franchise ? `${d.franchise}%` : ""} />
          <Field label="PSR" value={d.psr ? "Solicitado" : ""} />
          <Field label="Coberturas" value={(d.coverages || []).join(", ")} />
        </div>
      )}

      {d.notes && (
        <div className="pt-3 border-t border-border">
          <p className="text-[11px] text-muted-foreground">Observações</p>
          <p className="text-sm text-foreground whitespace-pre-wrap">{d.notes}</p>
        </div>
      )}

      <div className="pt-3 border-t border-border">
        <p className="text-[11px] text-muted-foreground mb-2">Documentos ({documents.length})</p>
        {documents.length > 0 ? (
          <div className="space-y-1">
            {documents.map((doc, i) => {
              const url = typeof doc === "string" ? doc : doc.url;
              const name = typeof doc === "string" ? `Documento ${i + 1}` : doc.name;
              return (
                <a key={i} href={url} target="_blank" rel="noreferrer" title={name} className="flex items-center gap-2 text-xs text-primary hover:underline bg-muted/30 rounded-md px-2 py-1.5">
                  <FileText className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{name}</span>
                </a>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Nenhum documento anexado</p>
        )}
      </div>
    </div>
  );
}