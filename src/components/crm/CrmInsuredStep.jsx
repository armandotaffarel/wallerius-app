import CrmField from '@/components/crm/CrmField';
const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').map(s => [s,s]);
export default function CrmInsuredStep({ form, set }) {
  return <div className="space-y-6">
    <div><h2 className="font-heading text-lg font-semibold">Quem é o segurado?</h2><p className="text-sm text-muted-foreground mt-1">Identificação e origem da oportunidade, sem alterar vínculos já existentes.</p></div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
      <CrmField label="Tipo de pessoa" name="person_type" value={form.person_type} onChange={v => set('person_type',v)} options={[["fisica","Pessoa física"],["juridica","Pessoa jurídica"]]} />
      <CrmField label="Nome completo / Razão social" name="client_name" value={form.client_name} onChange={v => set('client_name',v)} required />
      <CrmField label="CPF / CNPJ" name="client_cpf_cnpj" value={form.client_cpf_cnpj} onChange={v => set('client_cpf_cnpj',v)} required />
      <CrmField label="Propriedade / Empresa" name="property_name" value={form.property_name} onChange={v => set('property_name',v)} />
      <CrmField label="Cidade" name="city" value={form.city} onChange={v => set('city',v)} required />
      <CrmField label="Estado" name="state" value={form.state} onChange={v => set('state',v)} options={states} required />
      <CrmField label="Telefone / WhatsApp" name="client_phone" type="tel" value={form.client_phone} onChange={v => set('client_phone',v)} />
      <CrmField label="E-mail" name="client_email" type="email" value={form.client_email} onChange={v => set('client_email',v)} />
      <CrmField label="Origem" name="origin" value={form.origin} onChange={v => set('origin',v)} options={[["prospecting","Prospecção ativa"],["indication","Indicação"],["pivot","Cliente pivô"],["whatsapp","WhatsApp"],["event","Evento"],["other","Outro"]]} />
      <CrmField label="Quem fez a prospecção" name="prospection_agent_name" value={form.prospection_agent_name} onChange={v => set('prospection_agent_name',v)} />
    </div>
  </div>;
}