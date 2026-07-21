import { useState, useEffect } from "react";
import { ArrowLeftRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getUserDisplayName } from "@/lib/userDisplay";

export default function OperatorTransfer({ quote, canEdit, onTransfer }) {
  const [operators, setOperators] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!canEdit) return;
    base44.functions.invoke("listUsersByRole", { role: "backoffice" }).then((res) => setOperators(res.data?.users || []));
  }, [canEdit]);

  if (!canEdit) return null;

  const handleChange = async (email) => {
    if (email === (quote.operator_email || "")) return;
    const op = operators.find((u) => u.email === email);
    setSaving(true);
    await onTransfer({ operator_email: email, operator_name: op ? getUserDisplayName(op) : "" });
    setSaving(false);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-2">
      <div className="flex items-center gap-2">
        <ArrowLeftRight className="h-4 w-4 text-primary" />
        <p className="text-xs text-muted-foreground">Transferir para Outro Operador</p>
      </div>
      <Select value={quote.operator_email || ""} onValueChange={handleChange} disabled={saving}>
        <SelectTrigger className="bg-muted/50 h-8 text-xs max-w-xs"><SelectValue placeholder="Selecionar operador..." /></SelectTrigger>
        <SelectContent>
          {operators.map((o) => <SelectItem key={o.id} value={o.email}>{getUserDisplayName(o)}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}