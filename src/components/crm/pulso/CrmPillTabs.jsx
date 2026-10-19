// Navegação em abas (pills) da Operação Comercial. Substitui o layout de
// rolagem única por um fluxo guiado, sem alterar dados ou permissões.
const TABS = [
  { id: "visao-geral", label: "Visão geral" },
  { id: "funil", label: "Funil comercial" },
  { id: "prospects", label: "Prospects" },
  { id: "agenda", label: "Agenda de visitas" },
  { id: "rota", label: "Minha rota" },
  { id: "revisao", label: "Revisão semanal" },
  { id: "guia", label: "Guia e plano de início" },
];

export default function CrmPillTabs({ active, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-full border border-border bg-card p-1.5 shadow-soft">
      {TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          aria-pressed={active === t.id}
          className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors whitespace-nowrap ${
            active === t.id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}