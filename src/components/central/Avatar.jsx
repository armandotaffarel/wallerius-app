import React from "react";
import { cn } from "@/lib/utils";

const PALETTE = [
  "bg-primary/15 text-primary",
  "bg-secondary/15 text-secondary",
  "bg-chart-3/15 text-chart-3",
  "bg-chart-4/15 text-chart-4",
  "bg-chart-5/15 text-chart-5",
  "bg-muted text-muted-foreground",
];

export default function Avatar({ name, email, size = 36 }) {
  const initials = (() => {
    const src = name || email || "?";
    const parts = src.split(/[\s@]+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return src.slice(0, 2).toUpperCase();
  })();
  const hash = (email || name || "").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const cls = PALETTE[hash % PALETTE.length];
  return (
    <div
      className={cn("rounded-full flex items-center justify-center font-heading font-semibold shrink-0", cls)}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials}
    </div>
  );
}