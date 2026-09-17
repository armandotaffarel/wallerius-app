import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import QuotesTable from "@/components/quotes/QuotesTable";
import SolicitadasGroupCard from "@/components/quotes/SolicitadasGroupCard";

// Grupos de status para a aba "Todas" — cada seção agrupa os status de uma
// mesma fase do funil, ordenados internamente por data de CRIAÇÃO do processo
// (ordem já garantida pela página, que usa list("-created_date")). A etapa
// "Em Cotação" agrupa TODO o fluxo de cotação (rascunho, fila de atribuição,
// atribuída ao operador e cotação em andamento) e é renderizada à parte, no
// topo, pelo SolicitadasGroupCard — com botão "ATRIBUIR A MIM" para a fila.
const STATUS_GROUPS = [
  { key: "negociacao", label: "Em Negociação", statuses: ["em_negociacao_seguradora", "em_negociacao", "proposta_apresentada", "revisao_solicitada"] },
  { key: "pendencias", label: "Pendências", statuses: ["pendencia_informacoes", "pendencia_transmissao"] },
  { key: "envio", label: "Prontas / Enviadas", statuses: ["pronta_enviar_vendedor", "enviada_vendedor"] },
  { key: "fechamento", label: "Fechamento", statuses: ["negociacao_fechada", "dados_fechamento_pendente"] },
  { key: "transmissao", label: "Transmissão", statuses: ["aguardando_transmissao", "atribuida_transmissao", "em_transmissao", "transmitida"] },
];

export default function QuotesGroupedList({ quotes, userMap, user, userRole, onOpen, onDelete, onAssigned }) {
  // "Cotações Solicitadas" = processos enviados pelo vendedor, aguardando um
  // operador/Master pegar (aguardando_atribuicao). A fila com a ação de envio
  // (SolicitadasGroupCard) é visível apenas para operadores/Master; vendedores
  // apenas acompanham o status numa seção comum, sem botão de ação.
  const isOperator = ["master", "backoffice"].includes(userRole);
  // "Em Cotação" = toda a fase de cotação: rascunho (cadastrando), fila de
  // atribuição (aguardando_atribuicao), atribuída ao operador (atribuida_operador)
  // e cotação em andamento (em_cotacao). O processo só sai desta seção quando
  // avança para a próxima fase (pronta_enviar_vendedor / em_negociacao_seguradora).
  const EM_COTACAO_STATUSES = ["cadastrando", "aguardando_atribuicao", "atribuida_operador", "em_cotacao"];
  const solicitadas = quotes.filter((q) => EM_COTACAO_STATUSES.includes(q.status));
  const rest = quotes.filter((q) => !EM_COTACAO_STATUSES.includes(q.status));

  const groups = STATUS_GROUPS
    .map((g) => ({ ...g, items: rest.filter((q) => g.statuses.includes(q.status)) }))
    .filter((g) => g.items.length > 0);

  // Qualquer status não mapeado (ex.: finalizados que escapem do filtro) cai
  // num grupo "Outros" para nunca sumir da tela.
  const otherItems = rest.filter((q) => !STATUS_GROUPS.some((g) => g.statuses.includes(q.status)));
  if (otherItems.length > 0) groups.push({ key: "outros", label: "Outros", items: otherItems });

  return (
    <div className="space-y-4">
      {isOperator && solicitadas.length > 0 && (
        <SolicitadasGroupCard quotes={solicitadas} userMap={userMap} userRole={userRole} onOpen={onOpen} onDelete={onDelete} onAssigned={onAssigned} />
      )}
      {!isOperator && solicitadas.length > 0 && (
        <GroupSection label="Em Cotação" items={solicitadas} userMap={userMap} onOpen={onOpen} onDelete={onDelete} />
      )}
      {groups.map((g) => (
        <GroupSection key={g.key} label={g.label} items={g.items} userMap={userMap} onOpen={onOpen} onDelete={onDelete} />
      ))}
    </div>
  );
}

function GroupSection({ label, items, userMap, onOpen, onDelete }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden shadow-soft">
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex items-center gap-2.5 w-full px-4 py-3 bg-muted/30 hover:bg-muted/50 transition-colors",
          open && "border-b border-border"
        )}
      >
        <span className="h-2 w-2 rounded-full bg-primary/70 shrink-0" />
        <h3 className="text-sm font-semibold text-foreground">{label}</h3>
        <span className="text-xs font-medium text-muted-foreground bg-background border border-border rounded-full px-2 py-0.5 min-w-[24px] text-center">{items.length}</span>
        <ChevronDown className={cn("h-4 w-4 text-muted-foreground transition-transform ml-auto", !open && "-rotate-90")} />
      </button>
      {open && <QuotesTable quotes={items} userMap={userMap} onOpen={onOpen} onDelete={onDelete} bare />}
    </div>
  );
}