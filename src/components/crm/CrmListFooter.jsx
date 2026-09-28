import { Button } from '@/components/ui/button';

export default function CrmListFooter({ data }) {
  return <div className="flex flex-wrap justify-between items-center gap-3 px-4 py-3 border-t border-border text-xs text-muted-foreground">
    <span>{data.loading ? 'Carregando registros…' : `${data.rows.length} de ${data.total ?? '…'} registros`}</span>
    {data.more && <Button size="sm" variant="outline" disabled={data.loadingMore} onClick={() => data.loadMore()}>{data.loadingMore ? 'Carregando…' : 'Carregar mais'}</Button>}
    {data.error && <div role="alert" className="text-destructive">Não foi possível carregar. <button className="underline" onClick={() => data.refresh()}>Tentar novamente</button></div>}
  </div>;
}