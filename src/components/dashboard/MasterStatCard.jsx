import { cn } from "@/lib/utils";

// Paleta Executivo Escuro Premium — dark cards, acento único dourado.
// Verde (#1a3d2e) e grafite (#2c3035) usados como contraste neutro.
const PALETTE = {
  premio:   { iconBg: "bg-[#c5a059]/15",  iconText: "text-[#c5a059]", value: "text-white",        glow: "from-[#c5a059]/8" },
  apolices: { iconBg: "bg-white/8",       iconText: "text-[#d8d4cc]", value: "text-white",        glow: "from-white/5" },
  cotacoes: { iconBg: "bg-[#c5a059]/15",  iconText: "text-[#c5a059]", value: "text-white",        glow: "from-[#c5a059]/8" },
  revendas: { iconBg: "bg-white/8",       iconText: "text-[#d8d4cc]", value: "text-white",        glow: "from-white/5" },
};

export default function MasterStatCard({ icon: Icon, label, value, sub, palette = "premio", trend, trendDirection = "neutral", className }) {
  const p = PALETTE[palette] || PALETTE.premio;
  const trendColor = trendDirection === "up" ? "text-[#c5a059]" : trendDirection === "down" ? "text-red-400" : "text-[#6e7177]";
  return (
    <div className={cn(
      "relative overflow-hidden bg-[#1a1d21] border border-[#2c3035] rounded-lg p-5",
      "transition-colors duration-200 hover:border-[#c5a059]/40",
      className
    )}>
      <div className={cn("absolute inset-0 bg-gradient-to-br opacity-60 pointer-events-none", p.glow, "to-transparent")} />
      <div className="relative flex items-start gap-3.5">
        {Icon && (
          <div className={cn("h-11 w-11 rounded-md flex items-center justify-center shrink-0 border border-[#2c3035]", p.iconBg)}>
            <Icon className={cn("h-5 w-5", p.iconText)} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-medium text-[#a0a0a0] uppercase tracking-[0.12em] truncate">{label}</p>
          <p className={cn("text-2xl font-heading font-semibold leading-tight mt-1", p.value)}>{value}</p>
          <div className="flex items-center gap-2 mt-1.5">
            {sub && <p className="text-[11px] text-[#6e7177] truncate">{sub}</p>}
            {trend !== undefined && trend !== null && (
              <span className={cn("text-[11px] font-medium", trendColor)}>{trend}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}