import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useSelectedPreposto, setSelectedPrepostoId, getSelectedPrepostoId } from "@/hooks/useSelectedPreposto";
import { cn } from "@/lib/utils";

export default function PrepostoSelector({ collapsed }) {
  const [prepostos, setPrepostos] = useState([]);
  const selected = useSelectedPreposto();

  useEffect(() => {
    base44.entities.Preposto.list(200).then((l) => setPrepostos(l || [])).catch(() => {});
  }, []);

  if (collapsed) return null;

  return (
    <div className="px-3 pb-1">
      <p className="text-[10px] uppercase tracking-wider text-slate-400/70 mb-1 px-1">Preposto</p>
      <select
        value={selected}
        onChange={(e) => setSelectedPrepostoId(e.target.value)}
        className="w-full h-8 px-2 bg-sidebar-accent text-slate-200 text-xs rounded-md border border-sidebar-border/60 focus:outline-none focus:ring-1 focus:ring-sidebar-ring"
      >
        <option value="">TODOS</option>
        {prepostos.map((p) => (
          <option key={p.id} value={p.id} className="bg-slate-800 text-white">{p.codigo} — {p.nome}</option>
        ))}
      </select>
    </div>
  );
}