import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Plus, Trash2, Copy, ChevronUp, ChevronDown, Eye, EyeOff, CreditCard, Wallet, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Moeda BRL com suporte a sufixo "k"/"m" ─────────────────────────────────
export function parseBRL(raw) {
  if (raw == null) return 0;
  let s = String(raw).trim();
  if (!s) return 0;
  const low = s.toLowerCase();
  let mult = 1;
  const kx = low.match(/^(\d+)\s*([km])$/);
  if (kx) {
    s = kx[1];
    mult = kx[2] === "k" ? 1000 : 1000000;
  }
  s = s.replace(/r\$/gi, "").trim();
  const hasComma = s.includes(",");
  let cleaned;
  if (hasComma) {
    cleaned = s.replace(/\./g, "").replace(",", ".");
  } else {
    cleaned = s.replace(/\./g, "");
  }
  const num = parseFloat(cleaned) || 0;
  return num * mult;
}

export function formatBRL(num) {
  const n = Number(num) || 0;
  return `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Campo de moeda com identidade estável (não remonta / não perde foco)
function BrlInput({ value, onChange, placeholder }) {
  const [text, setText] = useState(value || "");
  useEffect(() => { setText(value || ""); }, [value]);
  const handleBlur = () => {
    const parsed = parseBRL(text);
    onChange(parsed ? formatBRL(parsed) : "");
  };
  return (
    <Input
      inputMode="decimal"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={handleBlur}
      placeholder={placeholder}
      className="bg-muted/40 text-sm h-9 mt-0.5"
    />
  );
}

const PAYMENT_METHODS = [
  { value: "Cartão de Crédito", icon: CreditCard },
  { value: "Débito em Conta Corrente", icon: Wallet },
  { value: "Boleto Bancário", icon: FileText },
];

const INSTALLMENT_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

// Editor genérico de listas repetíveis com suporte a:
// - toggle "Exibir no PDF"
// - duplicar item
// - reordenar (↑ ↓)
// - excluir com confirmação
// - campos de moeda (BRL), seletor de parcelas e botões de forma de pagamento
export default function PresentationRepeatableEditor({ label, addLabel, fields, items, setItems, defaultItem, nestedEditor, ctx }) {
  const [removing, setRemoving] = useState(null);

  const recalcInstallment = (item) => {
    const total = parseBRL(item.total_premium);
    const count = parseInt(String(item.installments_count).replace(/\D/g, ""), 10) || 0;
    if (total > 0 && count > 0) {
      return { ...item, installment_value: formatBRL(total / count) };
    }
    return item;
  };

  const update = (i, key, value) => {
    const next = items.map((it, idx) => {
      if (idx !== i) return it;
      let updated = { ...it, [key]: value };
      const field = fields.find((fl) => fl.key === key);
      if (field?.recalcInstallment) updated = recalcInstallment(updated);
      return updated;
    });
    setItems(next);
  };
  const updateItem = (i, newItem) => setItems(items.map((it, idx) => idx === i ? newItem : it));
  const remove = (i) => { setItems(items.filter((_, idx) => idx !== i)); setRemoving(null); };
  const add = () => {
    const base = defaultItem || Object.fromEntries(fields.map((f) => [f.key, f.type === "checkbox" ? false : ""]));
    setItems([...items, { ...base, show_in_pdf: true }]);
  };
  const duplicate = (i) => setItems([...items.slice(0, i + 1), { ...items[i] }, ...items.slice(i + 1)]);
  const moveUp = (i) => { if (i === 0) return; const n = [...items]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; setItems(n); };
  const moveDown = (i) => { if (i === items.length - 1) return; const n = [...items]; [n[i], n[i + 1]] = [n[i + 1], n[i]]; setItems(n); };
  const togglePdf = (i) => update(i, "show_in_pdf", !items[i].show_in_pdf);

  return (
    <div className="space-y-3">
      {items.length === 0 && (
        <div className="text-center py-6 text-sm text-muted-foreground border border-dashed border-border rounded-xl">
          Nenhum item adicionado. Clique em "{addLabel}" para começar.
        </div>
      )}
      {items.map((it, i) => {
        const hidden = it.show_in_pdf === false;
        return (
          <div key={i} className={cn("border rounded-xl p-3 transition-all", hidden ? "border-border/50 opacity-60" : "border-border bg-background")}>
            {/* Header do item */}
            <div className="flex items-center justify-between mb-2 gap-1">
              <span className="text-xs font-medium text-muted-foreground">#{i + 1}</span>
              <div className="flex items-center gap-1 ml-auto">
                <button
                  type="button"
                  onClick={() => togglePdf(i)}
                  className={cn("flex items-center gap-1 text-[11px] px-2 py-1 rounded-full transition-colors", hidden ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary")}
                  title={hidden ? "Oculto do PDF" : "Visível no PDF"}
                >
                  {hidden ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  {hidden ? "Oculto" : "Exibir"}
                </button>
                <button type="button" onClick={() => moveUp(i)} disabled={i === 0} className="p-1 rounded hover:bg-muted disabled:opacity-30" title="Mover para cima">
                  <ChevronUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => moveDown(i)} disabled={i === items.length - 1} className="p-1 rounded hover:bg-muted disabled:opacity-30" title="Mover para baixo">
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => duplicate(i)} className="p-1 rounded hover:bg-muted text-muted-foreground" title="Duplicar">
                  <Copy className="h-3.5 w-3.5" />
                </button>
                {removing === i ? (
                  <>
                    <button type="button" onClick={() => remove(i)} className="text-[11px] text-destructive font-medium px-2 py-1 rounded hover:bg-destructive/10">Confirmar</button>
                    <button type="button" onClick={() => setRemoving(null)} className="text-[11px] text-muted-foreground px-2 py-1 rounded hover:bg-muted">Cancelar</button>
                  </>
                ) : (
                  <button type="button" onClick={() => setRemoving(i)} className="p-1 rounded hover:bg-destructive/10 text-destructive" title="Excluir">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
            {/* Campos */}
            <div className="grid grid-cols-2 gap-2">
              {fields.map((f) =>
                f.type === "textarea" ? (
                  <div key={f.key} className="col-span-2">
                    <Label className="text-[11px] text-muted-foreground">{f.label}</Label>
                    <Textarea rows={2} value={it[f.key] || ""} onChange={(e) => update(i, f.key, e.target.value)} className="bg-muted/40 text-sm mt-0.5 resize-none" />
                  </div>
                ) : f.type === "checkbox" ? (
                  <label key={f.key} className="col-span-2 flex items-center gap-2 text-xs cursor-pointer">
                    <input type="checkbox" checked={!!it[f.key]} onChange={(e) => update(i, f.key, e.target.checked)} className="rounded" />
                    {f.label}
                  </label>
                ) : f.type === "separator" ? (
                  <div key={f.key} className="col-span-2"><Label className="text-[11px] font-semibold text-primary uppercase tracking-wide">{f.label}</Label></div>
                ) : f.type === "currency" ? (
                  <div key={f.key} className={f.col2 ? "col-span-2" : ""}>
                    <Label className="text-[11px] text-muted-foreground">{f.label}</Label>
                    <BrlInput value={it[f.key]} onChange={(v) => update(i, f.key, v)} placeholder={f.placeholder} />
                  </div>
                ) : f.type === "payment_method" ? (
                  <div key={f.key} className="col-span-2">
                    <Label className="text-[11px] text-muted-foreground block mb-1">{f.label}</Label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {PAYMENT_METHODS.map((pm) => {
                        const Icon = pm.icon;
                        const active = (it[f.key] || "").toLowerCase() === pm.value.toLowerCase();
                        return (
                          <button
                            key={pm.value}
                            type="button"
                            onClick={() => update(i, f.key, pm.value)}
                            className={cn(
                              "flex items-center justify-center gap-1.5 text-[11px] font-medium px-2 py-2 rounded-lg border transition-all",
                              active
                                ? "border-primary bg-primary/10 text-primary"
                                : "border-border bg-muted/30 text-muted-foreground hover:bg-muted/60"
                            )}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span className="truncate">{pm.value}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : f.type === "installments" ? (
                  <div key={f.key}>
                    <Label className="text-[11px] text-muted-foreground">{f.label}</Label>
                    <Select
                      value={it[f.key] ? String(it[f.key]) : undefined}
                      onValueChange={(v) => update(i, f.key, v)}
                    >
                      <SelectTrigger className="bg-muted/40 text-sm h-9 mt-0.5">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        {INSTALLMENT_OPTIONS.map((n) => (
                          <SelectItem key={n} value={String(n)}>{n}x sem juros</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : f.type === "objeto_select" ? (
                  <div key={f.key} className="col-span-2">
                    <Label className="text-[11px] text-muted-foreground">{f.label}</Label>
                    <Select
                      value={it[f.key] ? it[f.key] : "(geral)"}
                      onValueChange={(v) => update(i, f.key, v === "(geral)" ? "" : v)}
                    >
                      <SelectTrigger className="bg-muted/40 text-sm h-9 mt-0.5">
                        <SelectValue placeholder={f.placeholder || "Selecione o objeto"} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="(geral)">(Geral / Sem objeto)</SelectItem>
                        {((ctx && ctx.objetos) || []).map((o, k) => {
                          const label = o && (o.name || o.label);
                          if (!label) return null;
                          return <SelectItem key={k} value={label}>{label}</SelectItem>;
                        })}
                      </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <div key={f.key} className={f.col2 ? "col-span-2" : ""}>
                    <Label className="text-[11px] text-muted-foreground">{f.label}</Label>
                    <Input value={it[f.key] || ""} onChange={(e) => update(i, f.key, e.target.value)} placeholder={f.placeholder || ""} className="bg-muted/40 text-sm h-8 mt-0.5" />
                  </div>
                )
              )}
            </div>

            {/* Editor aninhado — ex.: coberturas associadas a esta opção */}
            {nestedEditor && (
              <div className="mt-3 pt-3 border-t border-border/60">
                {nestedEditor(it, (newItem) => updateItem(i, newItem))}
              </div>
            )}
          </div>
        );
      })}
      <Button type="button" size="sm" variant="outline" onClick={add} className="gap-1.5 text-primary border-primary/30 hover:bg-primary/5">
        <Plus className="h-3.5 w-3.5" /> {addLabel}
      </Button>
    </div>
  );
}