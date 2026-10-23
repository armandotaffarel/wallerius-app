import CrmField from '@/components/crm/CrmField';
import { channelLabels, resultLabels, crmToday, terminalStages } from '@/lib/crmWorkspace';
export default function CrmContactStep({ form, set }) {
  const failed = form.contact_result && !['realizado', 'outro_contato'].includes(form.contact_result);
  const active = !terminalStages.includes(form.stage);
  const hadContact = form.had_contact !== false;
  const setHad = (v) => set('had_contact', v);
  return <div className="space-y-5">
    <div><h2 className="font-heading text-lg font-semibold">{hadContact ? 'Como foi o contato?' : 'Programar primeira abordagem'}</h2><p className="text-sm text-muted-foreground mt-1">Registre a conversa e defina o próximo passo.</p></div>

    <div className="space-y-2">
      <p className="text-xs font-medium">Já houve contato? *</p>
      <div className="flex gap-2">
        <button type="button" onClick={() => setHad(true)} className={`rounded-md border px-4 py-2 text-sm cursor-pointer ${hadContact ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border'}`}>Sim, já houve</button>
        <button type="button" onClick={() => setHad(false)} className={`rounded-md border px-4 py-2 text-sm cursor-pointer ${!hadContact ? 'bg-primary text-primary-foreground border-primary' : 'bg-card text-foreground border-border'}`}>Não, primeira abordagem</button>
      </div>
    </div>

    {hadContact ? <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <CrmField label="Canal do contato" name="contact_channel" value={form.contact_channel} onChange={v => set('contact_channel', v)} options={Object.entries(channelLabels)} required />
        <CrmField label="Data deste contato" name="contact_date" type="date" max={crmToday()} value={form.contact_date} onChange={v => set('contact_date', v)} required />
        <CrmField label="Resultado do contato" name="contact_result" value={form.contact_result} onChange={v => set('contact_result', v)} options={Object.entries(resultLabels)} required />
        {form.contact_channel === 'whatsapp' && <CrmField label="Tentou ligação antes do WhatsApp?" name="call_before_whatsapp" value={form.call_before_whatsapp} onChange={v => set('call_before_whatsapp', v)} options={[["sim", "Sim"], ["nao", "Não"]]} required />}
      </div>
      <CrmField label={failed ? 'Registro da tentativa e motivo' : 'Informações da conversa'} name="conversation_notes" value={form.conversation_notes} onChange={v => set('conversation_notes', v)} multiline required />
      {active && <div className="space-y-5 border-t border-border pt-5">
        <h3 className="font-heading font-semibold">{failed ? 'Agendar nova tentativa' : 'Próximo contato'}</h3>
        {!failed && <CrmField label="O retorno foi combinado com o segurado?" name="return_kind" value={form.return_kind} onChange={v => set('return_kind', v)} options={[["combinado", "Sim, combinado com o segurado"], ["proprio", "Não, agendado por mim"]]} required />}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <CrmField label="Data do próximo retorno" name="next_followup" type="date" value={form.next_followup} onChange={v => set('next_followup', v)} required />
          <CrmField label="Horário (opcional)" name="next_followup_time" type="time" value={form.next_followup_time} onChange={v => set('next_followup_time', v)} />
        </div>
        <CrmField label="Objetivo do próximo contato" name="next_action" value={form.next_action} onChange={v => set('next_action', v)} required />
        <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">“Sem resposta” não avança a etapa nem encerra o negócio. O histórico anterior será preservado.</p>
      </div>}
    </> : <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <CrmField label="Data da primeira abordagem" name="next_followup" type="date" value={form.next_followup} onChange={v => set('next_followup', v)} required />
        <CrmField label="Horário (opcional)" name="next_followup_time" type="time" value={form.next_followup_time} onChange={v => set('next_followup_time', v)} />
      </div>
      <CrmField label="Objetivo da primeira abordagem" name="next_action" value={form.next_action} onChange={v => set('next_action', v)} required />
      <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">Sem contato ainda. Os dados do contato serão registrados quando a abordagem acontecer.</p>
    </>}
  </div>;
}