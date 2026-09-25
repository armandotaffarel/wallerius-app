import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { centralDataAudit } from '@/lib/centralDataAudit';

export default function DiagnosticoTab({ base, vendedores }) {
  const { datasets, issues } = useMemo(() => centralDataAudit(base, vendedores), [base, vendedores]);
  return <div className="space-y-4">
    <p className="text-sm text-muted-foreground">Retrato dos registros acessíveis agora. As pendências são sinais para conferência, não correções automáticas; os totais respeitam os limites de carregamento da Central.</p>
    <section className="bg-card border border-border rounded-xl p-5 space-y-3">
      <h2 className="font-heading font-semibold text-foreground">Dados que já podemos acompanhar</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">{datasets.map(([label, count, detail]) => <div key={label} className="rounded-lg border border-border bg-muted/20 p-3">
        <p className="text-xs text-muted-foreground">{label}</p><p className="font-heading font-semibold text-xl">{count.toLocaleString('pt-BR')}</p><p className="text-xs text-muted-foreground mt-1">{detail}</p>
      </div>)}</div>
    </section>
    <section className="bg-card border border-border rounded-xl p-5 space-y-3">
      <h2 className="font-heading font-semibold text-foreground">Informações a conferir nos cadastros</h2>
      <div className="grid md:grid-cols-2 gap-2">{issues.map(([label, count, path, guidance]) => <Link key={label} to={path} className="rounded-lg border border-border px-4 py-3 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="flex justify-between gap-3"><span className="text-sm font-medium">{label}</span><span className="text-sm font-semibold text-primary">{count.toLocaleString('pt-BR')}</span></div><p className="text-xs text-muted-foreground mt-1">{guidance}</p>
      </Link>)}</div>
    </section>
    <section className="bg-card border border-border rounded-xl p-5 space-y-2">
      <h2 className="font-heading font-semibold text-foreground">Informações que vale passar a registrar</h2>
      <p className="text-sm text-muted-foreground">Origem do contato e data do primeiro retorno nas oportunidades; próxima ação e prazo em cada negociação; seguradora, vínculo com o processo e vigência em cada fechamento; telefone e região dos clientes. Esses campos já existem: priorize o preenchimento antes de criar novos cadastros.</p>
    </section>
  </div>;
}