import { useEffect } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Plus, Trash2, CreditCard, Wallet, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatBRL, parseBRL } from "./PresentationRepeatableEditor";

const PAYMENT_METHODS = [
  { value: "Cartão de Crédito", icon: CreditCard },
  { value: "Débito em Conta Corrente", icon: Wallet },
  { value: "Boleto Bancário", icon: FileText },
];
const INSTALLMENT_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MAX_FORMS = 3;

function recalc(totalRaw, countRaw) {
  const total = parseBRL(totalRaw);
  const count = parseInt(String(countRaw).replace(/\D/g, ""), 10) || 0;
  return total > 0 && count > 0 ? formatBRL(total / count) : "";
}

export default function PaymentFormsEditor({ total_premium, forms, setForms }) {
  const list = Array.isArray(forms) ? forms : [];

  // Recalcula o valor da parcela de todas as formas quando o prêmio total muda
  useEffect(() => {
    if (!list.length) return;
    setForms(list.map((f) => ({ ...f, installment_value: recalc(total_premium, f.installments_count) })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total_premium]);

  const add = () => {
    if (list.length >= MAX_FORMS) return;
    setForms([...list, { method: "", installments_count: "", installment_value: "" }]);
  };
  const remove = (i) => setForms(list.filter((_, idx) => idx !== i));
  const update = (i, patch) => {
    setForms(
      list.map((f, idx) => {
        if (idx !== i) return f;
        const next = { ...f, ...patch };
        next.installment_value = recalc(total_premium, next.installments_count);
        return next;
      })
    );
  };

  return (
    <div className="rounded-lg bg-muted/30 p-3 border border-border/50">
      <div className="flex items-center gap-1.5 mb-1.5">
        <Wallet className="h-3.5 w-3.5 text-primary" />
        <span className="text-[11px] font-semibold text-primary uppercase tracking-wide">Formas de Pagamento (até {MAX_FORMS})</span>
      </div>
      <p className="text-[11px] text-muted-foreground mb-2">
        Adicione até {MAX_FORMS} formas de pagamento. O valor da parcela é calculado automaticamente (sem juros): prêmio total ÷ nº de parcelas.
      </p>

      <div className="space-y-2">
        {list.length === 0 && (
          <div className="text-center py-3 text-xs text-muted-foreground border border-dashed border-border rounded-lg">
            Nenhuma forma de pagamento. Clique em “Adicionar Forma”.
          </div>
        )}
        {list.map((f, i) => (
          <div key={i} className="rounded-lg border border-border bg-background p-2.5">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-medium text-muted-foreground">Forma #{i + 1}</span>
              <button type="button" onClick={() => remove(i)} className="p-1 rounded hover:bg-destructive/10 text-destructive" title="Remover">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mb-2">
              {PAYMENT_METHODS.map((pm) => {
                const Icon = pm.icon;
                const active = (f.method || "").toLowerCase() === pm.value.toLowerCase();
                return (
                  <button
                    key={pm.value}
                    type="button"
                    onClick={() => update(i, { method: pm.value })}
                    className={cn(
                      "flex items-center justify-center gap-1.5 text-[11px] font-medium px-2 py-2 rounded-lg border transition-all",
                      active ? "border-primary bg-primary/10 text-primary" : "border-border bg-muted/30 text-muted-foreground hover:bg-muted/60"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">{pm.value}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label className="text-[11px] text-muted-foreground">Nº de Parcelas</Label>
                <Select value={f.installments_count ? String(f.installments_count) : undefined} onValueChange={(v) => update(i, { installments_count: v })}>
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
              <div>
                <Label className="text-[11px] text-muted-foreground">Valor da Parcela</Label>
                <div className="h-9 mt-0.5 flex items-center px-3 rounded-md border border-input bg-muted/40 text-sm font-medium">
                  {f.installment_value || "R$ 0,00"}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {list.length < MAX_FORMS && (
        <Button type="button" size="sm" variant="outline" onClick={add} className="mt-2 gap-1.5 text-primary border-primary/30 hover:bg-primary/5">
          <Plus className="h-3.5 w-3.5" /> Adicionar Forma
        </Button>
      )}
    </div>
  );
}