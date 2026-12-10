import { Phone, Calendar, MoreVertical, Edit, Trash2, CalendarClock, FileText, ExternalLink } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/shared/StatusBadge";
import { normalizeStage, stageLabel } from "@/lib/crmStageMap";

const productLabels = {
  rural: "Rural", equipment: "Equipamentos", patrimonial: "Patrimonial",
  fleet: "Frota", life: "Vida", auto: "Auto", liability: "RC Geral", other: "Outros"
};

// Card de oportunidade no Kanban do CRM. Exibe o botão "Criar cotação" quando a
// etapa é "Pronto para cotar" (e ainda não há cotação vinculada), ou "Abrir
// cotação" quando já existe vínculo — integração direta com o módulo de Cotações.
export default function OpportunityCard({ opp, onEdit, onDelete, onCreateQuote, userRole }) {
  const navigate = useNavigate();
  const stage = normalizeStage(opp.stage);
  const isReady = stage === "pronto_para_cotar";
  const hasQuote = !!opp.quotation_id;

  return (
    <div className="bg-background border border-border rounded-lg p-3 hover:border-primary/30 transition-colors">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-foreground leading-tight">{opp.client_name}</p>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 -mr-1" onClick={e => e.stopPropagation()}>
              <MoreVertical className="h-3 w-3" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onEdit}><Edit className="h-3.5 w-3.5 mr-2" />Editar</DropdownMenuItem>
            <DropdownMenuItem onClick={onDelete} className="text-destructive"><Trash2 className="h-3.5 w-3.5 mr-2" />Excluir</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {opp.ramo && <p className="text-[11px] text-muted-foreground mt-0.5">{opp.ramo}</p>}
      {opp.estimated_premium > 0 && (
        <p className="text-xs font-semibold text-secondary mt-1.5">R$ {opp.estimated_premium.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
      )}
      {hasQuote && (
        <div className="mt-1.5 flex items-center gap-1.5 text-[10px] text-primary">
          <FileText className="h-2.5 w-2.5" />
          <span>Cotação nº {opp.quotation_number || "—"}</span>
          {opp.quotation_status && <StatusBadge status={opp.quotation_status} />}
        </div>
      )}
      <div className="flex items-center gap-3 mt-2 flex-wrap">
        {opp.client_phone && <div className="flex items-center gap-1 text-[10px] text-muted-foreground"><Phone className="h-2.5 w-2.5" />{opp.client_phone}</div>}
        {opp.next_followup && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground" title="Data de retorno">
            <CalendarClock className="h-2.5 w-2.5" />
            {new Date(opp.next_followup).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-border/40">
        <p className="text-[10px] text-muted-foreground/70 italic">{opp.salesperson_name || "-"}</p>
        {opp.created_date && (
          <div className="flex items-center gap-1 text-[10px] text-muted-foreground/70">
            <Calendar className="h-2.5 w-2.5" />
            {new Date(opp.created_date).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
          </div>
        )}
      </div>
      {(isReady || hasQuote) && (
        <div className="mt-2 pt-2 border-t border-border/40">
          {hasQuote ? (
            <Button size="sm" variant="outline" className="w-full h-7 text-[11px]" onClick={(e) => { e.stopPropagation(); navigate(`/processo-cotacao?id=${opp.quotation_id}`); }}>
              <ExternalLink className="h-3 w-3 mr-1.5" /> Abrir cotação
            </Button>
          ) : (
            <Button
              size="sm"
              className="w-full h-7 text-[11px] bg-primary text-primary-foreground"
              onClick={(e) => { e.stopPropagation(); onCreateQuote?.(opp); }}
            >
              <FileText className="h-3 w-3 mr-1.5" /> Criar cotação
            </Button>
          )}
        </div>
      )}
    </div>
  );
}