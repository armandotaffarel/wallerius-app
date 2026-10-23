import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import CrmField from '@/components/crm/CrmField';
import CrmPrivateDocuments from '@/components/crm/CrmPrivateDocuments';
import CurrencyInput from '@/components/shared/CurrencyInput';
import { productFromRamo } from '@/lib/crmPhases';
export default function CrmDemandStep({ form, set, onBusy }) {
  const { data, error, isPending } = useQuery({ queryKey: ['crm-insurance-lines'], queryFn: () => base44.entities.InsuranceLine.filter({ active: true }, { distinct: 'name', limit: 1000 }) });
  const names = data?.items || [];
  const options = (form.ramo && !names.includes(form.ramo) ? [form.ramo, ...names] : names).map(n => [n, n]);
  // Ramo → categoria do produto: preenche automaticamente, sem perguntar de novo.
  const onRamo = (v) => {
    set('ramo', v);
    const auto = productFromRamo(v);
    if (auto && auto !== form.product) set('product', auto);
  };
  return <div className="space-y-5">
    <div><h2 className="font-heading text-lg font-semibold">Qual demanda foi identificada?</h2><p className="text-sm text-muted-foreground mt-1">O ramo pode ser identificado depois na prospecção; os dados técnicos são exigidos ao avançar para cotação.</p></div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
      <CrmField label="Ramo" name="ramo" value={form.ramo} onChange={onRamo} options={options} disabled={isPending} />
      <CrmField label="Categoria do produto (preenchida pelo ramo)" name="product" value={form.product} onChange={v => set('product', v)} options={[["rural", "Rural"], ["equipment", "Equipamentos"], ["patrimonial", "Patrimonial"], ["fleet", "Frota"], ["life", "Vida"], ["auto", "Automóvel"], ["liability", "Responsabilidade civil"], ["corporate", "Empresarial"], ["other", "Outros"]]} />
      <label className="block space-y-2 text-xs font-medium">Prêmio estimado (R$)<CurrencyInput value={form.estimated_premium || 0} onChange={v => set('estimated_premium', v)} /></label>
      <CrmField label="Seguradora atual" name="current_insurer" value={form.current_insurer} onChange={v => set('current_insurer', v)} />
      <CrmField label="Vencimento da apólice atual (se informado)" name="current_policy_end_date" type="date" value={form.current_policy_end_date} onChange={v => set('current_policy_end_date', v)} />
      {form.product === 'rural' && <><CrmField label="Área (ha)" name="area_ha" type="number" min="0" value={form.area_ha} onChange={v => set('area_ha', v)} /><CrmField label="Cultura" name="culture" value={form.culture} onChange={v => set('culture', v)} /></>}
    </div>
    {error && <p role="alert" className="text-xs text-destructive">Não foi possível carregar os ramos.</p>}
    <CrmField label="Bens a segurar (um por linha)" name="insured_items" value={(form.insured_items || []).join('\n')} onChange={v => set('insured_items', v.split('\n'))} multiline />
    <CrmField label="Descrição do risco / Demanda" name="risk_description" value={form.risk_description} onChange={v => set('risk_description', v)} multiline />
    <CrmField label="Observações" name="notes" value={form.notes} onChange={v => set('notes', v)} multiline />
    <CrmPrivateDocuments documents={form.documents || []} onChange={v => set('documents', v)} onBusy={onBusy} />
  </div>;
}