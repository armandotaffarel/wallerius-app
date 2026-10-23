import { useState } from 'react';
import { Button } from '@/components/ui/button';
import CrmInsuredStep from '@/components/crm/CrmInsuredStep';
import CrmContactStep from '@/components/crm/CrmContactStep';
import CrmDemandStep from '@/components/crm/CrmDemandStep';
import CrmReviewStep from '@/components/crm/CrmReviewStep';
import { crmToday, crmDate, validateCrmStep } from '@/lib/crmWorkspace';
const steps = ['Segurado', 'Contato', 'Demanda', 'Revisão'];
export default function CrmGuidedForm({ opp, onSave, onCancel, ownerLabel, contactOnly = false }) {
  const [form, setForm] = useState(() => ({
    ...{ client_name: '', product: 'other', stage: 'lead', person_type: 'fisica', origin: 'prospecting', documents: [], insured_items: [] },
    ...opp,
    had_contact: contactOnly ? true : !!(opp?.contact_result || (opp?.contact_history || []).length),
    contact_date: contactOnly ? crmToday() : (opp?.contact_date || opp?.first_contact_date || crmToday()),
    first_contact_date: opp?.first_contact_date || crmToday(),
    conversation_notes: contactOnly ? '' : opp?.conversation_notes || '',
    next_followup: contactOnly ? '' : (opp?.next_followup || '').slice(0, 10),
    next_action: contactOnly ? '' : opp?.next_action || '',
    current_policy_end_date: (opp?.current_policy_end_date || '').slice(0, 10),
  }));
  const [step, setStep] = useState(contactOnly ? 1 : 0);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const buildPayload = (isDraft) => ({ ...form, is_draft: !!isDraft, first_approach: form.had_contact === false });
  const submit = async e => {
    e.preventDefault();
    setError('');
    const checks = contactOnly ? [1] : step === 3 ? [0, 1, 2] : [step];
    for (const s of checks) { const issue = validateCrmStep(form, s, opp); if (issue) { setError(issue); setStep(s); return; } }
    if (step < 3 && !contactOnly) { setStep(step + 1); return; }
    setSaving(true);
    try { await onSave(buildPayload(false), contactOnly, false); } catch (e) { setError(e.message || 'Não foi possível salvar. Seus dados permanecem no formulário.'); } finally { setSaving(false); }
  };
  const saveDraft = async () => {
    setSaving(true);
    try { await onSave(buildPayload(true), contactOnly, true); } catch (e) { setError(e.message || 'Não foi possível salvar o rascunho.'); } finally { setSaving(false); }
  };
  return <div className="space-y-6" data-testid="crm-guided-form">
    <div className="flex flex-wrap justify-between items-start gap-3">
      <div>
        <p className="text-xs text-muted-foreground mb-2">CRM / Pipeline · {contactOnly ? 'Novo contato' : 'Cadastro guiado'}</p>
        <h1 className="text-2xl font-heading font-bold">{contactOnly ? 'Registrar contato' : opp ? 'Editar oportunidade' : 'Nova oportunidade'}</h1>
        <p className="text-sm text-muted-foreground mt-1">{contactOnly ? opp?.client_name : 'Uma etapa de cada vez. Tudo conectado à oportunidade.'}</p>
      </div>
      <Button variant="outline" onClick={onCancel} disabled={saving || uploading}>Voltar ao CRM</Button>
    </div>
    {!contactOnly && <div className="grid grid-cols-4 border-b border-border">{steps.map((title, i) => <div key={title} aria-current={i === step ? 'step' : undefined} className={`flex items-center gap-2 py-4 border-b-2 text-xs sm:text-sm ${i === step ? 'border-primary text-primary font-semibold' : 'border-transparent text-muted-foreground'}`}><span className="rounded-full border border-border w-6 h-6 flex items-center justify-center shrink-0">{i + 1}</span>{title}</div>)}</div>}
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_240px] gap-6 items-start">
      <form onSubmit={submit} className="rounded-xl border border-border bg-card p-5 md:p-7 space-y-6">
        {error && <p role="alert" className="rounded-lg bg-destructive/10 text-destructive p-3 text-sm">{error}</p>}
        {step === 0 && <CrmInsuredStep form={form} set={set} />}
        {step === 1 && <CrmContactStep form={form} set={set} />}
        {step === 2 && <CrmDemandStep form={form} set={set} onBusy={setUploading} />}
        {step === 3 && <CrmReviewStep form={form} ownerLabel={ownerLabel} />}
        <div className="border-t border-border pt-5 flex flex-wrap justify-between items-center gap-3">
          <Button type="button" variant="outline" disabled={saving || uploading} onClick={() => step === 0 || contactOnly ? onCancel() : setStep(step - 1)}>{step === 0 || contactOnly ? 'Cancelar' : 'Voltar'}</Button>
          <div className="flex items-center gap-2">
            {!contactOnly && <Button type="button" variant="outline" disabled={saving || uploading} onClick={saveDraft}>{saving ? 'Salvando…' : 'Salvar rascunho'}</Button>}
            <Button type="submit" disabled={saving || uploading}>{saving ? 'Salvando…' : contactOnly ? 'Salvar contato' : step === 3 ? 'Concluir registro' : 'Continuar'}</Button>
          </div>
        </div>
      </form>
      <aside className="rounded-xl border border-border bg-card p-5 space-y-5">
        <div><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Esta oportunidade</p><h3 className="font-semibold mt-2 break-words">{form.client_name || 'Novo segurado'}</h3><p className="text-xs text-muted-foreground">{form.city} {form.state}</p></div>
        <div className="border-t border-border pt-4"><p className="text-xs text-muted-foreground">Responsável</p><p className="text-sm font-medium mt-1">{ownerLabel}</p></div>
        <div className="border-t border-border pt-4"><p className="text-xs text-muted-foreground">Próximo retorno</p><p className="font-medium mt-1">{crmDate(form.next_followup)} {form.next_followup_time}</p><p className="text-xs text-muted-foreground mt-1">{form.next_action || 'A definir'}</p></div>
        {form.is_draft && <p className="rounded-md bg-chart-3/10 text-chart-3 px-2 py-1 text-xs font-medium">Rascunho — complete os dados depois</p>}
      </aside>
    </div>
  </div>;
}