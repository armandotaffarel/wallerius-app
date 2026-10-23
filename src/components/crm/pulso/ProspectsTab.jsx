import ProspectsCards from "@/components/crm/pulso/ProspectsCards";

// 02 — Prospects (Clientes e oportunidades) em cartões, com faixa horizontal
// de vendedores, filtros rápidos e prioridade calculada pelo próximo passo.
export default function ProspectsTab({ user, opps, seller, vendedorOptions, onViewAsVendedor, isMaster, onOpen, onQuote, onAgendar, onContact, onStageSaved, onBackToOverview }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-muted text-foreground text-xs font-semibold px-2 py-0.5 mb-1">02</span>
          <h2 className="font-heading text-xl font-bold text-foreground">Clientes e oportunidades</h2>
          <p className="text-sm text-muted-foreground mt-0.5">Contatos, necessidades e próximos passos em cartões.</p>
        </div>
        <button onClick={onBackToOverview} className="text-sm text-foreground hover:underline shrink-0">Visão geral ↗</button>
      </div>
      <ProspectsCards opps={opps || []} seller={seller} vendedorOptions={vendedorOptions || []} onViewAsVendedor={onViewAsVendedor} isMaster={isMaster} onOpen={onOpen} onQuote={onQuote} onAgendar={onAgendar} onContact={onContact} onStageSaved={onStageSaved} />
    </div>
  );
}