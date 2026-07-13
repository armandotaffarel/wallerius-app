import { useState, useEffect } from "react";
import { UserCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function PrepostoAssignment({ quote, canEdit, onAssign }) {
  const [prepostos, setPrepostos] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!canEdit) return;
    base44.entities.User.filter({ role: "preposto" }).then(setPrepostos);
  }, [canEdit]);

  const handleChange = async (email) => {
    setSaving(true);
    if (email === "none") {
      await onAssign("", "");
    } else {
      const p = prepostos.find((u) => u.email === email);
      await onAssign(email, p?.full_name || "");
    }
    setSaving(false);
  };

  if (!canEdit && !quote.preposto_email) return null;

  return (
    <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between gap-3 flex-wrap">
      <div className="flex items-center gap-2">
        <UserCheck className="h-4 w-4 text-primary" />
        <div>
          <p className="text-xs text-muted-foreground">Preposto Vinculado</p>
          <p className="text-sm font-medium text-foreground">{quote.preposto_name || quote.preposto_email || "Nenhum"}</p>
        </div>
      </div>
      {canEdit && (
        <Select value={quote.preposto_email || "none"} onValueChange={handleChange} disabled={saving}>
          <SelectTrigger className="bg-muted/50 w-52 h-8 text-xs"><SelectValue placeholder="Vincular preposto..." /></SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Nenhum</SelectItem>
            {prepostos.map((p) => <SelectItem key={p.id} value={p.email}>{p.full_name || p.email}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}