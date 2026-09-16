import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import QuotesTable from "@/components/quotes/QuotesTable";

// Grupos de status para a aba "Todas" — cada seção agrupa os status de uma
// mesma fase do funil, ordenados internamente por data de CRIAÇÃO do processo
// (ordem já garantida pela página, que usa list("-created_date")).
const STATUS_GROUPS = [
  { key: "cotacao", label: "Em Cotação", statuses: ["cadastrando", "aguardando_atribuicao", "atribuida_operador", "em_cotacao"] },
  { key: "negociacao", label: "Em Negociação", statuses: ["em_negociacao_seguradora", "em_negociacao", "proposta_apresentada", "revisao_solicitada"] },
  { key: "pendencias", label: "Pendências", statuses: ["pendencia_informacoes", "pendencia_transmissao"] },
  { key: "envio", label: "Prontas / Enviadas", statuses: ["pronta_enviar_vendedor", "enviada_vendedor"] },
  { key: "fechamento", label: "Fechamento", statuses: ["negociacao_fechada", "dados_fechamento_pendente"] },
  { key: "transmissao", label: "Transmissão", statuses: ["aguardando_transmissao", "atribuida_transmissao", "em_transmissao", "transmitida"] },
];

export default function QuotesGroupedList({ quotes, userMap, onOpen, onDelete }) {
  const groups = STATUS_GROUPS
    .map((g) => ({ ...g, items: quotes.filter((q) => g.statuses.includes(q.status)) }))
    .filter((g) => g.items.length > 0);

  // Qualquer status não mapeado (ex.: finalizados que escapem do filtro) cai
  // num grupo "Outros" para nunca sumir da tela.
  const otherItems = quotes.filter((q) => !STATUS_GROUPS.some((g) => g.statuses.includes(q.status)));
  if (otherItems.length > 0) groups.push({ key: "outros", label: "Outros", items: otherItems });

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <GroupSection key={g.key} label={g.label} items={g.items} userMap={userMap} onOpen={onOpen} onDelete={onDelete} />
      ))}
    </div>
  );
}

function GroupSection({ label, items, userMap, onOpen, onDelete }) {
  const [open, setOpen] = useState(true);
  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 w-full mb-2"
      >
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform", !open && "-rotate-90")} />
        <h3 className="text-sm font-semibold text-foreground">{label}</h3>
        <span className="text-xs font-medium text-muted-foreground bg-muted rounded-full px-2 py-0.5">{items.length}</span>
      </button>
      {open && <QuotesTable quotes={items} userMap={userMap} onOpen={onOpen} onDelete={onDelete} />}
    </div>
  );
}