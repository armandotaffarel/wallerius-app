import { getInsurerColor } from "@/lib/insurerColors";

// Exibe o nome da seguradora com um ponto colorido da cor de marca.
// Mantém legibilidade em qualquer tom de fundo (somente o ponto carrega a cor).
export default function InsurerBadge({ name, size = "sm", showName = true, className = "" }) {
  if (!name) return <span className="text-muted-foreground">-</span>;
  const color = getInsurerColor(name);
  const dot = size === "lg" ? "h-3 w-3" : "h-2.5 w-2.5";
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap align-middle ${className}`}>
      <span
        className={`${dot} rounded-full shrink-0`}
        style={{ background: color, boxShadow: `0 0 0 2px ${color}25` }}
      />
      {showName && <span className="text-foreground font-medium">{name}</span>}
    </span>
  );
}