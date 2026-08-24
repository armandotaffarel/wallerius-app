import { ShieldCheck } from "lucide-react";

// Selo persistente de Ambiente Demonstrativo, exibido no topo do app em modo demo.
export default function DemoBanner() {
  return (
    <div className="h-8 shrink-0 bg-amber-500 text-white flex items-center justify-center gap-2 px-4 text-xs font-medium">
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
      <span className="font-semibold">Ambiente Demonstrativo</span>
      <span className="hidden sm:inline opacity-90">· dados e valores não representam registros reais · navegação em somente leitura</span>
    </div>
  );
}