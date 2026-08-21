import { Field, SelectField } from "./PropostaField";

// Campos por ramo. AUT detalhado conforme spec; demais ramos usam campos genéricos.
const USO_OPTIONS = [
  { value: "Particular", label: "Particular" },
  { value: "Taxi", label: "Táxi" },
  { value: "App", label: "Aplicativo" },
  { value: "Comercial", label: "Comercial" },
];
const ESTADO_CIVIL = [
  { value: "Solteiro", label: "Solteiro(a)" },
  { value: "Casado", label: "Casado(a)" },
  { value: "Divorciado", label: "Divorciado(a)" },
  { value: "Viuvo", label: "Viúvo(a)" },
  { value: "Uniao Estavel", label: "União Estável" },
];
const SIM_NAO = [
  { value: "sim", label: "Sim" },
  { value: "nao", label: "Não" },
];

export default function PropostaTabDadosRamo({ form, set }) {
  const d = form.dados_ramo || {};
  const setD = (k, v) => set("dados_ramo", { ...d, [k]: v });
  const ramo = form.ramo_codigo || "";

  const isAUT = ramo === "AUT";

  return (
    <div className="space-y-5 max-w-5xl">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isAUT ? (
          <>
            <Field label="Placa" value={d.placa} onChange={(v) => setD("placa", v)} placeholder="ABC1234" />
            <Field label="Chassi" value={d.chassi} onChange={(v) => setD("chassi", v)} placeholder="9BWZZZ..." />
            <Field label="Veículo" value={d.veiculo} onChange={(v) => setD("veiculo", v)} placeholder="Modelo / Ano" className="md:col-span-2" />
            <SelectField label="Uso *" value={d.uso} onChange={(v) => setD("uso", v)} options={USO_OPTIONS} placeholder="Selecione o uso" required />
            <SelectField label="Estado Civil" value={d.estado_civil} onChange={(v) => setD("estado_civil", v)} options={ESTADO_CIVIL} placeholder="Selecione" />
            <SelectField label="Condutores 18-25 anos? *" value={d.condutores_18a25} onChange={(v) => setD("condutores_18a25", v)} options={SIM_NAO} placeholder="Selecione" required />
            <Field label="Principal Condutor" value={d.principal_condutor} onChange={(v) => setD("principal_condutor", v)} />
          </>
        ) : (
          <>
            <Field label="Objeto / Bem Segurado" value={d.objeto} onChange={(v) => setD("objeto", v)} className="md:col-span-2" />
            <Field label="Localização do Risco" value={d.localizacao} onChange={(v) => setD("localizacao", v)} className="md:col-span-2" />
            <Field label="Cobertura Desejada" value={d.cobertura} onChange={(v) => setD("cobertura", v)} className="md:col-span-2" />
            <Field label="Observações Técnicas" value={d.observacoes_tecnicas} onChange={(v) => setD("observacoes_tecnicas", v)} rows={3} className="md:col-span-2" />
          </>
        )}
      </div>
    </div>
  );
}