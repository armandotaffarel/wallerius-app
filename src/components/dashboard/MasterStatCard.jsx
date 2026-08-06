import { cn } from "@/lib/utils";

// Paleta institucional Wallerius Agro — local ao Dashboard Master.
// Verde escuro institucional, verde médio e dourado discreto como destaque.
const PALETTE = {
  premio:   { iconBg: "bg-[#0b3320]/10",     iconText: "text-[#0b3320]",   value: "text-[#0b3320]"   },
  apolices: { iconBg: "bg-[#2d5a37]/12",    iconText: "text-[#2d5a37]",   value: "text-[#1f3a26]"   },
  cotacoes: { iconBg: "bg-[#b89554]/15",    iconText: "text-[#9b7a3a]",   value: "text-[#1f3a26]"   },
  revendas: { iconBg: "bg-[#0b3320]/10",    iconText: "text-[#0b3320]",   value: "text-[#0b3320]"   },
};

// Cartão de KPI dedicado ao Dashboard Master — visual compacto, ícone em
// círculo, valor em destaque. Não compartilha com os demais dashboards para
// isolar a identidade visual e não impactar ResellerDashboard/OperatorDashboard.
export default function MasterStatCard({ icon: Icon, label, value, sub, palette = "premio", trend, trendDirection = "neutral", className }) {
  const p = PALETTE[palette] || PALETTE.premio;
  const trendColor = trendDirection === "up" ? "text-[#2d5a37]" : trendDirection === "down" ? "text-destructive" : "text-slate-400";
  return (
    <div className={cn(
      "bg-white border border-slate-200/70 rounded-xl p-5",
      "shadow-[0_1px_2px_rgba(15,40,23,0.04)] hover:shadow-[0_2px_10px_rgba(15,40,23,0.07)]",
      "transition-shadow duration-200",
      className
    )}>
      <div className="flex items-start gap-3.5">
        {Icon && (
          <div className={cn("h-11 w-11 rounded-full flex items-center justify-center shrink-0 ring-1 ring-slate-100", p.iconBg)}>
            <Icon className={cn("h-5 w-5", p.iconText)} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium text-slate-500 uppercase tracking-wider truncate">{label}</p>
          <p className={cn("text-2xl font-heading font-bold leading-tight mt-0.5", p.value)}>{value}</p>
          <div className="flex items-center gap-2 mt-1">
            {sub && <p className="text-[11px] text-slate-400 truncate">{sub}</p>}
            {trend !== undefined && trend !== null && (
              <span className={cn("text-[11px] font-medium", trendColor)}>{trend}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}