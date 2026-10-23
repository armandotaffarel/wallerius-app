import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import {
  STAGE_PHASES,
  normalizeStage,
  stageLabel,
  stageColor,
  stageExplanation,
  missingFieldsForReadyToQuote,
  fieldLabel,
} from "@/lib/crmStageMap";

// Seletor de etapa da oportunidade — agrupado pelas cinco fases, com a
// explicação de cada etapa e confirmações necessárias ao mudar. Usado no
// topo da Ficha do Prospect e nos cartões.
export default function CrmStageSelector({ opp, onSaved }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const current = normalizeStage(opp.stage);
  const currentDef = STAGE_PHASES.flatMap((p) => p.stages).includes(current)
    ? { color: stageColor(opp.stage) }
    : { color: "hsl(215 20% 55%)" };

  const handleChange = async (stageId) => {
    if (stageId === current || saving) return;
    let patch = { stage: stageId };
    if (stageId === "perdido") {
      const reason = window.prompt("Informe o motivo de encerramento (não fechado):");
      if (!reason || !reason.trim()) {
        toast({ title: "Motivo obrigatório", description: "Informe o motivo de perda para encerrar o negócio.", variant: "destructive" });
        return;
      }
      patch = { stage: "perdido", loss_reason: reason.trim(), agenda_concluded: true };
    } else if (stageId === "pronto_para_cotar") {
      const missing = missingFieldsForReadyToQuote(opp);
      if (missing.length) {
        toast({ title: "Dados mínimos pendentes", description: "Faltam: " + missing.map(fieldLabel).join(", "), variant: "destructive" });
        return;
      }
      patch = { stage: "pronto_para_cotar", ready_to_quote_at: new Date().toISOString() };
    } else if (stageId === "em_cotacao") {
      if (!opp.quotation_id) {
        toast({ title: "Vincule a cotação", description: "Gere a cotação a partir da ficha para avançar para “Cotação em andamento”.", variant: "destructive" });
        return;
      }
      patch = { stage: "em_cotacao" };
    } else if (stageId === "proposta_apresentada") {
      if (!opp.quotation_id) {
        toast({ title: "Identifique a proposta", description: "Vincule a cotação/proposta apresentada antes de avançar.", variant: "destructive" });
        return;
      }
      patch = { stage: "proposta_apresentada" };
    } else if (stageId === "emissao") {
      if (!window.confirm("Confirmar aceite do cliente e solicitação de emissão? A apólice será confirmada após a emissão pela seguradora.")) return;
      patch = { stage: "emissao" };
    }
    setSaving(true);
    try {
      await base44.entities.CRMOpportunity.update(opp.id, patch);
      toast({ title: "Etapa atualizada", description: stageLabel(stageId) });
      onSaved?.(opp.id, stageId);
    } catch (e) {
      toast({ title: "Erro ao alterar etapa", description: e?.message || "", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors hover:bg-muted/60 disabled:opacity-60"
          style={{ borderColor: currentDef.color, color: currentDef.color, backgroundColor: `${currentDef.color}14` }}
        >
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: currentDef.color }} />
          {stageLabel(opp.stage)}
          <ChevronDown className="h-3.5 w-3.5 opacity-60" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72 max-h-[60vh] overflow-y-auto">
        {STAGE_PHASES.map((phase) => (
          <div key={phase.id} className="py-1">
            <p className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{phase.label}</p>
            {phase.stages.map((sId) => {
              const expl = stageExplanation(sId);
              return (
                <DropdownMenuItem key={sId} onSelect={() => handleChange(sId)} className="flex flex-col items-start gap-0.5 py-2 cursor-pointer">
                  <div className="flex items-center gap-2 w-full">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: stageColor(sId) }} />
                    <span className="flex-1 text-sm">{stageLabel(sId)}</span>
                    {sId === current && <Check className="h-4 w-4 text-primary" />}
                  </div>
                  {expl && <p className="text-[11px] text-muted-foreground leading-snug pl-[18px]">{expl}</p>}
                </DropdownMenuItem>
              );
            })}
          </div>
        ))}
        <div className="py-1 border-t border-border">
          <p className="px-2 py-1 text-[10px] uppercase tracking-wider text-destructive/80 font-semibold">Encerramento</p>
          <DropdownMenuItem onSelect={() => handleChange("perdido")} className="flex flex-col items-start gap-0.5 py-2 cursor-pointer">
            <div className="flex items-center gap-2 w-full">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: stageColor("perdido") }} />
              <span className="flex-1 text-sm">Não fechado</span>
              {current === "perdido" && <Check className="h-4 w-4 text-primary" />}
            </div>
            <p className="text-[11px] text-muted-foreground leading-snug pl-[18px]">{stageExplanation("perdido")}</p>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}