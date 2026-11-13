import { useState } from "react";
import { Pencil } from "lucide-react";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";

// Campo do cabeçalho do processo: mostra o valor e, para quem pode editar, abre a
// lista de opções ao clicar no lápis (volta ao texto ao escolher ou ao sair da lista).
export default function ProcessHeaderEditableField({ label, text, note, value, onChange, canEdit, disabled, onEditStart, children }) {
  const [editing, setEditing] = useState(false);

  const startEditing = () => {
    onEditStart?.();
    setEditing(true);
  };

  const handleChange = (next) => {
    setEditing(false);
    onChange(next);
  };

  return (
    <div className="min-w-0">
      <p className="text-muted-foreground">{label}</p>
      {editing ? (
        <Select defaultOpen value={value} onValueChange={handleChange} onOpenChange={(open) => { if (!open) setEditing(false); }}>
          <SelectTrigger className="h-7 text-xs bg-muted/50"><SelectValue placeholder="Selecione..." /></SelectTrigger>
          <SelectContent>{children}</SelectContent>
        </Select>
      ) : (
        <div className="flex items-center gap-1">
          <p className="font-medium text-foreground truncate">{text || "-"}</p>
          {canEdit && (
            <button
              type="button"
              onClick={startEditing}
              disabled={disabled}
              title={`Alterar ${label.toLowerCase()}`}
              className="text-muted-foreground hover:text-primary shrink-0 disabled:opacity-50"
            >
              <Pencil className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
      {note && <p className="text-[11px] text-muted-foreground truncate">{note}</p>}
    </div>
  );
}