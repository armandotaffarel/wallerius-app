import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { SelectItem, SelectSeparator } from "@/components/ui/select";
import { getUserDisplayName } from "@/lib/userDisplay";
import useResponsibleOptions from "@/hooks/useResponsibleOptions";
import { resolveResponsible, currentResponsibleValue } from "@/lib/processResponsible";
import ProcessHeaderEditableField from "@/components/quoteprocess/ProcessHeaderEditableField";

const groupLabel = "px-2 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground";

// Vendedor e Revenda do processo — único ponto de edição desse vínculo.
// Quando não há vendedor exclusivo, a própria revenda pode ser a vendedora.
export default function ProcessResponsibleFields({ quote, canEdit, busy, onChange }) {
  const [resellerName, setResellerName] = useState("");
  const [editingStarted, setEditingStarted] = useState(false);
  const options = useResponsibleOptions(editingStarted);
  const { vendedores, revendas, prepostos, loaded } = options;

  useEffect(() => {
    // "TODAS" é um sentinel do master (não é um id de revenda válido) — buscar gera 404.
    if (!quote.reseller_id || quote.reseller_id === "TODAS") { setResellerName(""); return; }
    base44.entities.Reseller.get(quote.reseller_id).then((r) => setResellerName(r?.name || "")).catch(() => setResellerName(""));
  }, [quote.reseller_id]);

  // Vínculos antigos do bloco de prepostos seguem visíveis enquanto diferirem do vendedor/revenda.
  const preposto = quote.preposto_name || quote.preposto_email;
  const hasOtherPreposto = preposto && (quote.preposto_email || "") !== (quote.salesperson_email || "");
  const hasOtherRevenda = resellerName && quote.preposto_revenda_name && quote.preposto_revenda_id !== quote.reseller_id;
  const loading = !loaded && <p className="px-2 py-1.5 text-xs text-muted-foreground">Carregando...</p>;
  const startEditing = () => setEditingStarted(true);

  return (
    <>
      <ProcessHeaderEditableField
        label="Vendedor"
        text={quote.salesperson_name || quote.salesperson_email}
        note={hasOtherPreposto ? `Preposto: ${preposto}` : ""}
        value={currentResponsibleValue(quote, options)}
        onChange={(value) => onChange(resolveResponsible(value, options))}
        canEdit={canEdit}
        disabled={busy}
        onEditStart={startEditing}
      >
        {loading}
        {vendedores.map((v) => <SelectItem key={v.id} value={v.email}>{getUserDisplayName(v)}</SelectItem>)}
        {revendas.length > 0 && (
          <>
            <SelectSeparator />
            <p className={groupLabel}>Revendas</p>
            {revendas.map((r) => (
              <SelectItem key={r.id} value={`revenda:${r.id}`} disabled={!r.email}>
                {r.name} ({r.email ? "revenda" : "revenda sem e-mail"})
              </SelectItem>
            ))}
          </>
        )}
        {prepostos.length > 0 && (
          <>
            <SelectSeparator />
            <p className={groupLabel}>Prepostos (sem cadastro)</p>
            {prepostos.map((p) => <SelectItem key={p.id} value={`preposto:${p.id}`}>{p.nome} (preposto)</SelectItem>)}
          </>
        )}
      </ProcessHeaderEditableField>
      <ProcessHeaderEditableField
        label="Revenda/Canal"
        text={resellerName || quote.preposto_revenda_name}
        note={hasOtherRevenda ? `Preposto revenda: ${quote.preposto_revenda_name}` : ""}
        value={revendas.some((r) => r.id === quote.reseller_id) ? quote.reseller_id : ""}
        onChange={(reseller_id) => onChange({ reseller_id })}
        canEdit={canEdit}
        disabled={busy}
        onEditStart={startEditing}
      >
        {loading}
        {revendas.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
      </ProcessHeaderEditableField>
    </>
  );
}