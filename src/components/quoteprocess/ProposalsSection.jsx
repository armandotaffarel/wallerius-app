import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Plus, FileText, Star, StickyNote, Pencil } from "lucide-react";
import ProposalFormDialog from "./ProposalFormDialog";

const fmt = (v) => `R$ ${Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`;

export default function ProposalsSection({ quote, proposals, canEdit, onAdd, onEdit, canChoose, onChoose, hideCommission }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const openNew = () => { setEditing(null); setOpen(true); };
  const openEdit = (p) => { setEditing(p); setOpen(true); };
  const handleOpenChange = (v) => { setOpen(v); if (!v) setEditing(null); };

  const handleSave = async (data) => {
    if (editing && onEdit) {
      await onEdit(editing.id, data);
    } else {
      await onAdd(data);
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-heading font-semibold">Propostas ({proposals.length})</h3>
        {canEdit && (
          <Button size="sm" onClick={openNew} className="bg-primary text-primary-foreground h-7 px-2 text-xs">
            <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar Proposta
          </Button>
        )}
      </div>

      {proposals.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma proposta cadastrada ainda.</p>}

      <div className="grid sm:grid-cols-2 gap-3">
        {proposals.map((p) => (
          <div key={p.id} className="border border-border/60 rounded-lg p-3 space-y-1.5 bg-muted/20">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground truncate">{p.insurer}</p>
              <div className="flex items-center gap-2 shrink-0">
                {p.recommended && <span className="flex items-center gap-1 text-[10px] text-secondary"><Star className="h-3 w-3 fill-secondary" /> Recomendada</span>}
                {canEdit && (
                  <button type="button" onClick={() => openEdit(p)} className="text-muted-foreground hover:text-primary" title="Editar proposta">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            {p.product && <p className="text-xs text-muted-foreground">Produto: <span className="text-foreground font-medium">{p.product}</span></p>}
            <p className="text-xs text-muted-foreground">Prêmio líquido: <span className="text-foreground font-medium">{fmt(p.net_premium)}</span></p>
            <p className="text-xs text-muted-foreground">Prêmio total: <span className="text-foreground font-medium">{fmt(p.total_premium)}</span></p>
            <p className="text-xs text-muted-foreground">Comissão: <span className="text-foreground font-medium">{p.commission_rate}%{!hideCommission ? ` (${fmt(p.commission_value)})` : ""}</span></p>
            {p.deductible && <p className="text-xs text-muted-foreground">Franquia: <span className="text-foreground font-medium">{p.deductible}</span></p>}
            {p.installments_count && <p className="text-xs text-muted-foreground">Parcelas: <span className="text-foreground font-medium">{p.installments_count}x{p.installment_value ? ` de ${fmt(p.installment_value)}` : ""}</span></p>}
            {p.validity_date && <p className="text-xs text-muted-foreground">Validade: <span className="text-foreground font-medium">{new Date(p.validity_date + "T00:00:00").toLocaleDateString("pt-BR")}</span></p>}
            {(p.pdf_urls || []).map((d, i) => (
              <a key={i} href={d.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline"><FileText className="h-3.5 w-3.5" /> {d.name || `Ver PDF ${i + 1}`}</a>
            ))}
            {!p.pdf_urls?.length && p.pdf_url && <a href={p.pdf_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-primary hover:underline"><FileText className="h-3.5 w-3.5" /> Ver PDF</a>}
            {p.notes && (
              <div className="pt-2 mt-1 border-t border-border/50 flex gap-2">
                <StickyNote className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                <div>
                  <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-0.5">Observações</p>
                  <p className="text-xs text-foreground whitespace-pre-wrap leading-relaxed">{p.notes}</p>
                </div>
              </div>
            )}
            {canChoose && (
              <Button size="sm" variant="outline" className="w-full h-7 text-xs mt-1" onClick={() => onChoose(p)}>Selecionar esta proposta</Button>
            )}
          </div>
        ))}
      </div>

      <ProposalFormDialog open={open} onOpenChange={handleOpenChange} onSave={handleSave} editing={editing} />
    </div>
  );
}