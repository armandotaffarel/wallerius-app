import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Pencil, CalendarPlus, Phone, MessageCircle, Archive, Truck, DollarSign, ShieldCheck, Building2, FileText, CalendarClock } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import CrmOpportunityHistory from "@/components/crm/CrmOpportunityHistory";
import CrmContatoInline from "@/components/crm/CrmContatoInline";
import CreateTaskFromOpportunityDialog from "@/components/crm/CreateTaskFromOpportunityDialog";
import CrmRemarcarDialog from "@/components/crm/CrmRemarcarDialog";
import { crmDate, crmMoney, channelLabels, returnLabels, resultLabels, productLabels } from "@/lib/crmWorkspace";
import { stageLabel, quoteStatusLabel, quoteStatusColor } from "@/lib/crmStageMap";

function Field({ label, value, fallback = "A identificar" }) {
  return (
    <div>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="text-sm font-medium text-foreground mt-0.5">{value || fallback}</p>
    </div>
  );
}

// Ficha do Prospect — slide-over à direita. Substitui a página de detalhe
// cheia, preservando ações (editar, agendar, contato, cotação, histórico).
export default function FichaProspect({ opp, open, onOpenChange, onEdit, onQuote, onRefresh, onArchive, onReload }) {
  const { toast } = useToast();
  const [taskOpen, setTaskOpen] = useState(false);
  const [remarcarOpen, setRemarcarOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  if (!open || !opp) return null;

  const isRenewal = opp.stage === "renewal" || !!(opp.current_insurer || opp.current_policy_end_date);
  const whatsapp = opp.client_phone ? `https://wa.me/55${String(opp.client_phone).replace(/\D/g, "")}` : null;
  const tel = opp.client_phone ? `tel:${opp.client_phone.replace(/\D/g, "")}` : null;

  const handleTask = () => { toast({ title: "Tarefa criada", description: "O aviso foi registrado no processo do cliente." }); if (onRefresh) onRefresh(opp.id); };

  const handleArchive = async () => {
    if (!confirm(`Arquivar o prospect "${opp.client_name}"? Ele sairá da lista ativa e poderá ser reaberto depois editando a etapa.`)) return;
    setArchiving(true);
    try {
      await base44.entities.CRMOpportunity.update(opp.id, { stage: "perdido", loss_reason: "Arquivado pelo vendedor", agenda_concluded: true });
      toast({ title: "Prospect arquivado", description: "O registro foi preservado e pode ser reaberto editando a etapa." });
      onOpenChange(false);
      if (onRefresh) onRefresh(opp.id);
      if (onReload) onReload();
    } catch (e) {
      toast({ title: "Erro ao arquivar", description: e?.message || "", variant: "destructive" });
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40" onClick={() => onOpenChange(false)} />
      <div className="relative w-full max-w-md h-full bg-background shadow-xl overflow-y-auto animate-fade-in">
        {/* Header */}
        <div className="sticky top-0 bg-background border-b border-border px-5 py-4 z-10">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Ficha do prospect</p>
            <button onClick={() => onOpenChange(false)} className="text-muted-foreground hover:text-foreground text-xl leading-none">×</button>
          </div>
          <div className="mt-2">
            <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-foreground">{stageLabel(opp.stage)}</span>
            <h2 className="text-xl font-heading font-bold text-foreground mt-2">{opp.client_name}</h2>
            <p className="text-xs uppercase tracking-wider text-muted-foreground mt-0.5">{opp.salesperson_name || "Responsável não informado"}</p>
          </div>
          <div className="flex gap-2 mt-3">
            <Button variant="outline" size="sm" onClick={() => onEdit(opp)}><Pencil className="h-4 w-4 mr-1.5" /> Editar cadastro</Button>
            <Button size="sm" onClick={() => setTaskOpen(true)}><CalendarPlus className="h-4 w-4 mr-1.5" /> + Agendar</Button>
            <Button variant="outline" size="sm" onClick={() => setRemarcarOpen(true)} disabled={!opp.next_followup}><CalendarClock className="h-4 w-4 mr-1.5" /> Remarcar</Button>
          </div>
        </div>

        <div className="px-5 py-5 space-y-5">
          {/* Próximo passo */}
          <div className="rounded-lg border border-primary/40 bg-primary/5 p-4">
            <p className="text-[11px] uppercase tracking-wider text-primary/80">Próximo passo</p>
            <p className="text-sm font-semibold text-primary mt-1">{opp.next_action || "Agendar primeira visita"}</p>
            <p className="text-xs text-muted-foreground mt-0.5 capitalize">{opp.next_followup ? new Date(opp.next_followup + "T00:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" }) : "Data a definir"}</p>
          </div>

          {/* Perfil e decisão */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-heading font-semibold text-foreground">Perfil e decisão</h3>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <Field label="CPF / CNPJ" value={opp.client_cpf_cnpj} />
              <Field label="E-mail" value={opp.client_email} />
              <Field label="Papel do contato" />
              <Field label="Melhor contato" value={opp.client_phone} />
              <Field label="Área aproximada" value={opp.area_ha ? `${opp.area_ha} ha` : ""} />
              <Field label="Produção / atividade" value={opp.culture || opp.property_name} />
            </div>
          </section>

          <hr className="border-border" />

          {/* Diagnóstico dos seguros */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-heading font-semibold text-foreground">Diagnóstico dos seguros</h3>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              <Field label="Situação atual" value={isRenewal ? "Renovação" : "Novo negócio"} />
              <Field label="Seguradora atual" value={opp.current_insurer} />
              <Field label="Corretora atual" />
              <Field label="Motivo para avaliar" value={opp.risk_description} fallback="A identificar" />
            </div>
          </section>

          <hr className="border-border" />

          {/* Equipamentos */}
          <section>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-muted-foreground" />
                <h3 className="font-heading font-semibold text-foreground">Equipamentos</h3>
                <span className="text-xs rounded-full bg-muted px-2 py-0.5">{(opp.insured_items || []).length}</span>
              </div>
              <button onClick={() => onEdit(opp)} className="text-xs text-primary hover:underline">+ Adicionar</button>
            </div>
            {(opp.insured_items || []).length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-5 text-center text-xs text-muted-foreground">Mapeie as máquinas e equipamentos para transformar a visita em uma coleta objetiva.</div>
            ) : (
              <ul className="space-y-1.5">
                {(opp.insured_items || []).map((it, i) => <li key={i} className="rounded-md border border-border/60 px-3 py-2 text-sm">{typeof it === "string" ? it : it.name || JSON.stringify(it)}</li>)}
              </ul>
            )}
          </section>

          <hr className="border-border" />

          {/* Negociação e apoio do operacional */}
          <section>
            <div className="flex items-center gap-2 mb-3">
              <DollarSign className="h-4 w-4 text-muted-foreground" />
              <h3 className="font-heading font-semibold text-foreground">Negociação e apoio do operacional</h3>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-muted/30 p-4">
              <Field label="Prêmio estimado" value={opp.estimated_premium ? crmMoney(opp.estimated_premium) : ""} />
              <Field label="Prêmio cotado" value={opp.closing?.net_premium ? crmMoney(opp.closing.net_premium) : ""} />
              <Field label="Comissão prevista" />
              <Field label="Comissão bruta estimada" />
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 mt-3">
              <Field label="Seguradora proposta" value={opp.closing?.insurer} />
              <Field label="Previsão de decisão" />
              <Field label="Situação no operacional" value={opp.quotation_id ? quoteStatusLabel(opp.quotation_status) : "Não encaminhado"} />
              <Field label="Responsável técnico" />
              <Field label="Enviado ao operacional" />
              <Field label="Prazo do operacional" />
            </div>
            <p className="text-[11px] text-muted-foreground mt-3">Valores e comissão dependem de preenchimento. Comissão estimada não representa recebimento ou resultado líquido.</p>
            {opp.quotation_id && (
              <Button asChild variant="outline" size="sm" className="mt-3"><Link to={`/quote-process?id=${opp.quotation_id}`}><FileText className="h-4 w-4 mr-1.5" /> Acompanhar cotação</Link></Button>
            )}
            {!opp.quotation_id && (
              <Button variant="outline" size="sm" className="mt-3" onClick={() => onQuote(opp)}><FileText className="h-4 w-4 mr-1.5" /> Abrir cotação</Button>
            )}
          </section>

          <hr className="border-border" />

          {/* Histórico e atividades */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-heading font-semibold text-foreground">Histórico e atividades</h3>
            </div>
            <CrmContatoInline opp={opp} onSaved={onRefresh} />
            <div className="mt-3">
              <CrmOpportunityHistory opp={opp} />
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-background border-t border-border px-5 py-3 flex items-center justify-between gap-2">
          <Button variant="outline" size="sm" onClick={handleArchive} disabled={archiving} className="text-destructive border-destructive/30 hover:bg-destructive/5 hover:text-destructive">
            <Archive className="h-4 w-4 mr-1.5" /> {archiving ? "Arquivando..." : "Arquivar prospect"}
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={!tel} asChild={!!tel}><a href={tel || "#"}><Phone className="h-4 w-4 mr-1.5" /> Ligar</a></Button>
            <Button variant="outline" size="sm" disabled={!whatsapp} asChild={!!whatsapp}><a href={whatsapp || "#"} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4 mr-1.5" /> WhatsApp</a></Button>
          </div>
        </div>

        <CreateTaskFromOpportunityDialog open={taskOpen} onOpenChange={setTaskOpen} opp={opp} onCreated={handleTask} />
        <CrmRemarcarDialog open={remarcarOpen} onOpenChange={setRemarcarOpen} target={{ type: "opportunity", id: opp.id, client_name: opp.client_name, current_date: opp.next_followup }} onSaved={() => onRefresh?.(opp.id)} />
      </div>
    </div>
  );
}