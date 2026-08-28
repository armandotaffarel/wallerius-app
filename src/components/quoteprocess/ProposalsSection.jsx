import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Star } from "lucide-react";
import ProposalFormDialog from "./ProposalFormDialog";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

export default function ProposalsSection({ proposals, canEdit, onAdd, canChoose, onChoose, hideCommission }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-heading font-semibold">Propostas ({proposals.length})</h3>
        {canEdit && (
          <Button size="sm" onClick={() => setOpen(true)} className="bg-primary text-primary-foreground h-7 px-2 text-xs">
            <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar Proposta
          </Button>
        )}
      </div>

      {proposals.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma proposta cadastrada ainda.</p>}

      <div className="grid sm:grid-cols-2 gap-3">
        {proposals.map((p) => (
          <div key={p.id} className="border border-border/60 rounded-lg p-3 space-y-1.5 bg-muted/20">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">{p.insurer}</p>
              {p.recommended && <span className="flex items-center gap-1 text-[10px] text-secondary"><Star className="h-3 w-3 fill-secondary" /> Recomendada</span>}
            </div>
            <p className="text-xs text-muted-foreground">Prêmio líquido: <span className="text-foreground font-medium">{fmt(p.net_premium)}</span></p>
            <p className="text-xs text-muted-foreground">Prêmio total: <span className="text-foreground font-medium">{fmt(p.total_premium)}</span></p>
            {!hideCommission && (
              <p className="text-xs text-muted-foreground">Comissão: <span className="text-foreground font-medium">{p.commission_rate}% ({fmt(p.commission_value)})</span></p>
            )}
            {(p.pdf_urls || []).map((d, i) => (
              <a key={i} href={d.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline"><FileText className="h-3.5 w-3.5" /> {d.name || `Ver PDF ${i + 1}`}</a>
            ))}
            {!p.pdf_urls?.length && p.pdf_url && <a href={p.pdf_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline"><FileText className="h-3.5 w-3.5" /> Ver PDF</a>}
            {canChoose && (
              <Button size="sm" variant="outline" className="w-full h-7 text-xs mt-1" onClick={() => onChoose(p)}>Selecionar esta proposta</Button>
            )}
          </div>
        ))}
      </div>

      <ProposalFormDialog open={open} onOpenChange={setOpen} onSave={onAdd} hideCommission={hideCommission} />
    </div>
  );
}