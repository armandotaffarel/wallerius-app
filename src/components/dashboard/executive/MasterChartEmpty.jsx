import { BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function MasterChartEmpty({ children, className }) {
  return (
    <div className={cn("grid min-h-52 place-content-center justify-items-center gap-3 rounded-xl text-center", className)}>
      <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
        <BarChart3 className="size-5" aria-hidden="true" />
      </span>
      <p className="px-4 text-sm text-muted-foreground">{children}</p>
    </div>
  );
}