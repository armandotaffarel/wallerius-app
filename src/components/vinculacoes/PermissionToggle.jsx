import { Check, X, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

// Cada célula do grid de permissões mostra explicitamente o estado:
//  - "Permitir" (verde) = operação permitida
//  - "Negar"    (vermelho) = operação negada
//  - "—"        (cinza) = operação não aplicável a este módulo (ex.: Excluir em Dashboard)
export default function PermissionToggle({ allowed, applicable, onChange, ariaLabel }) {
  if (!applicable) {
    return (
      <span
        aria-label={`${ariaLabel} — não aplicável`}
        title="Operação não aplicável a este módulo"
        className="justify-self-center flex h-7 w-[84px] items-center justify-center rounded-md bg-muted/40 text-muted-foreground/50 cursor-not-allowed"
      >
        <Minus className="h-3.5 w-3.5" />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={onChange}
      aria-pressed={allowed}
      aria-label={ariaLabel}
      title={allowed ? "Permitido — clique para negar" : "Negado — clique para permitir"}
      className={cn(
        "justify-self-center flex h-7 w-[84px] items-center justify-center gap-1 rounded-md border text-xs font-semibold transition-colors cursor-pointer",
        allowed
          ? "bg-emerald-100 hover:bg-emerald-200 text-emerald-700 border-emerald-300"
          : "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
      )}
    >
      {allowed ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
      {allowed ? "Permitir" : "Negar"}
    </button>
  );
}