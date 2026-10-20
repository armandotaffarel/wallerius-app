import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { CRM_STAGES_NEW, normalizeStage, stageLabel } from "@/lib/crmStageMap";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";

// Seletor de etapa do prospect — botão com a cor da etapa atual que abre um
// menu para trocar a etapa em um clique. Usado no topo da Ficha do Prospect.
export default function CrmStageSelector({ opp, onSaved }) {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);
  const current = normalizeStage(opp.stage);
  const currentDef = CRM_STAGES_NEW.find((s) => s.id === current) || CRM_STAGES_NEW[0];

  const handleChange = async (stageId) => {
    if (stageId === current || saving) return;
    setSaving(true);
    try {
      const patch = { stage: stageId };
      if (stageId === "perdido") {
        patch.loss_reason = opp.loss_reason || "Etapa alterada manualmente";
        patch.agenda_concluded = true;
      }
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
      <DropdownMenuContent align="start" className="w-56">
        <p className="px-2 py-1.5 text-[11px] uppercase tracking-wider text-muted-foreground">Mudar etapa</p>
        {CRM_STAGES_NEW.map((s) => (
          <DropdownMenuItem
            key={s.id}
            onSelect={() => handleChange(s.id)}
            className="flex items-center gap-2 cursor-pointer"
          >
            <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
            <span className="flex-1 text-sm">{s.label}</span>
            {s.id === current && <Check className="h-4 w-4 text-primary" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}