import ProspectsTable from "@/components/crm/pulso/ProspectsTable";

// 02 — Prospects (Clientes e oportunidades). Lista única no padrão visual
// da referência: toolbar enxuta + tabela com próx. passo e prioridade.
export default function ProspectsTab({ user, seller, onOpen, onQuote, onAgendar, onBackToOverview }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-muted text-foreground text-xs font-semibold px-2 py-0.5 mb-1">02</span>
          <h2 className="font-heading text-xl font-bold text-foreground">Clientes e oportunidades</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Contatos, necessidades e próximos passos em uma lista única.</p>
        </div>
        <button onClick={onBackToOverview} className="text-sm text-foreground hover:underline shrink-0">Visão geral ↗</button>
      </div>
      <ProspectsTable user={user} seller={seller} onOpen={onOpen} onQuote={onQuote} onAgendar={onAgendar} />
    </div>
  );
}