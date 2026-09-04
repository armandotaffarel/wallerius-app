import { useState, useEffect } from "react";
import { UserCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getUserDisplayName } from "@/lib/userDisplay";

export default function PrepostoAssignment({ quote, canEdit, onAssign }) {
  const [vendedores, setVendedores] = useState([]);
  const [prepostos, setPrepostos] = useState([]);
  const [revendas, setRevendas] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!canEdit) return;
    base44.functions.invoke("listUsersByRole", { role: "vendedor" }).then((res) => setVendedores(res.data?.users || []));
    base44.entities.Preposto.list("-created_date", 500).then(setPrepostos).catch(() => setPrepostos([]));
    base44.entities.Reseller.list("name").then(setRevendas);
  }, [canEdit]);

  // Ao escolher o Preposto Vendedor, a Revenda do Preposto é vinculada
  // automaticamente com a revenda (reseller_id) daquele vendedor — assim um
  // único vínculo Vendedor + Revenda fica consistente em uma só ação.
  // Aceita tanto vendedores cadastrados (e-mail) quanto prepostos sem e-mail (ID).
  const handleVendedorChange = async (value) => {
    setSaving(true);
    if (value === "none") {
      await onAssign({
        preposto_id: "",
        preposto_email: "",
        preposto_name: "",
        preposto_revenda_id: "",
        preposto_revenda_name: "",
      });
    } else if (value.startsWith("user:")) {
      const email = value.slice(5);
      const v = vendedores.find((u) => u.email === email);
      const r = v?.reseller_id ? revendas.find((x) => x.id === v.reseller_id) : null;
      await onAssign({
        preposto_id: "",
        preposto_email: email,
        preposto_name: v ? getUserDisplayName(v) : "",
        preposto_revenda_id: v?.reseller_id || "",
        preposto_revenda_name: r?.name || "",
      });
    } else if (value.startsWith("preposto:")) {
      const id = value.slice(9);
      const p = prepostos.find((x) => x.id === id);
      const r = p?.reseller_id ? revendas.find((x) => x.id === p.reseller_id) : null;
      await onAssign({
        preposto_id: id,
        preposto_email: p?.email || "",
        preposto_name: p?.nome || "",
        preposto_revenda_id: p?.reseller_id || "",
        preposto_revenda_name: r?.name || p?.reseller_name || "",
      });
    }
    setSaving(false);
  };

  const handleRevendaChange = async (id) => {
    setSaving(true);
    const r = revendas.find((x) => x.id === id);
    await onAssign({
      preposto_id: quote.preposto_id || "",
      preposto_email: quote.preposto_email || "",
      preposto_name: quote.preposto_name || "",
      preposto_revenda_id: id === "none" ? "" : id,
      preposto_revenda_name: id === "none" ? "" : r?.name || "",
    });
    setSaving(false);
  };

  const currentValue = quote.preposto_id
    ? `preposto:${quote.preposto_id}`
    : quote.preposto_email
    ? `user:${quote.preposto_email}`
    : "none";

  if (!canEdit && !quote.preposto_email && !quote.preposto_id && !quote.preposto_revenda_id) return null;

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      <div className="flex items-center gap-2">
        <UserCheck className="h-4 w-4 text-primary" />
        <p className="text-xs text-muted-foreground">Prepostos do Processo (Vendedor + Revenda)</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <p className="text-[11px] text-muted-foreground mb-1">Preposto Vendedor</p>
          {canEdit ? (
            <Select value={currentValue} onValueChange={handleVendedorChange} disabled={saving}>
              <SelectTrigger className="bg-muted/50 h-8 text-xs"><SelectValue placeholder="Vincular vendedor..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhum</SelectItem>
                {vendedores.map((v) => <SelectItem key={v.id} value={`user:${v.email}`}>{getUserDisplayName(v)}</SelectItem>)}
                {prepostos.length > 0 && vendedores.length > 0 && <SelectItem value="_sep" disabled>— Prepostos —</SelectItem>}
                {prepostos.map((p) => <SelectItem key={p.id} value={`preposto:${p.id}`}>{p.nome}{p.email ? ` (${p.email})` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm font-medium text-foreground">{quote.preposto_name || quote.preposto_email || "Nenhum"}</p>
          )}
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground mb-1">Preposto Revenda</p>
          {canEdit ? (
            <Select value={quote.preposto_revenda_id || "none"} onValueChange={handleRevendaChange} disabled={saving}>
              <SelectTrigger className="bg-muted/50 h-8 text-xs"><SelectValue placeholder="Vincular revenda..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Nenhuma</SelectItem>
                {revendas.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm font-medium text-foreground">{quote.preposto_revenda_name || "Nenhuma"}</p>
          )}
        </div>
      </div>
    </div>
  );
}