import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import CrmField from '@/components/crm/CrmField';
const states = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ').map(s => [s, s]);
export default function CrmInsuredStep({ form, set }) {
  const doc = (form.client_cpf_cnpj || '').replace(/\D/g, '');
  const { data: dupData } = useQuery({
    queryKey: ['crm-client-dup', doc],
    queryFn: async () => { try { return await base44.entities.Client.filter({ cpf_cnpj: form.client_cpf_cnpj }, { limit: 5 }); } catch (_e) { return []; } },
    enabled: doc.length >= 8,
  });
  const dups = Array.isArray(dupData) ? dupData : (dupData?.items || []);
  return <div className="space-y-6">
    <div><h2 className="font-heading text-lg font-semibold">Quem é o segurado?</h2><p className="text-sm text-muted-foreground mt-1">Identificação e origem da oportunidade, sem alterar vínculos já existentes.</p></div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
      <CrmField label="Tipo de pessoa" name="person_type" value={form.person_type} onChange={v => set('person_type', v)} options={[["fisica", "Pessoa física"], ["juridica", "Pessoa jurídica"]]} />
      <CrmField label="Nome completo / Razão social" name="client_name" value={form.client_name} onChange={v => set('client_name', v)} required />
      <CrmField label="CPF / CNPJ" name="client_cpf_cnpj" value={form.client_cpf_cnpj} onChange={v => set('client_cpf_cnpj', v)} required />
      <CrmField label="Propriedade / Empresa" name="property_name" value={form.property_name} onChange={v => set('property_name', v)} />
      <CrmField label="Município (cidade)" name="city" value={form.city} onChange={v => set('city', v)} required />
      <CrmField label="Estado (UF)" name="state" value={form.state} onChange={v => set('state', v)} options={states} required />
      <CrmField label="Telefone / WhatsApp" name="client_phone" type="tel" value={form.client_phone} onChange={v => set('client_phone', v)} />
      <CrmField label="E-mail" name="client_email" type="email" value={form.client_email} onChange={v => set('client_email', v)} />
      <CrmField label="Origem" name="origin" value={form.origin} onChange={v => set('origin', v)} options={[["prospecting", "Prospecção ativa"], ["indication", "Indicação"], ["pivot", "Cliente pivô"], ["whatsapp", "WhatsApp"], ["event", "Evento"], ["other", "Outro"]]} />
      <CrmField label="Quem fez a prospecção" name="prospection_agent_name" value={form.prospection_agent_name} onChange={v => set('prospection_agent_name', v)} />
    </div>
    <p className="text-xs text-muted-foreground -mt-2">Informe ao menos um telefone ou e-mail para concluir. O endereço completo é solicitado apenas na cotação.</p>
    {dups.length > 0 && (
      <div className="rounded-lg border border-chart-3/30 bg-chart-3/5 p-3 text-sm">
        <p className="font-medium text-foreground">Cliente(s) com este CPF/CNPJ já cadastrado(s):</p>
        <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
          {dups.map((c) => <li key={c.id}>{c.name || c.client_name || 'Cliente'} {c.city ? `· ${c.city}/${c.state || ''}` : ''}</li>)}
        </ul>
        <p className="text-xs text-muted-foreground mt-1">Ao concluir, a oportunidade será vinculada conforme as regras atuais, sem duplicar o cliente.</p>
      </div>
    )}
  </div>;
}