import { useEffect } from 'react';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

export default function useCrmRecords(query, sort = '-updated_date') {
  const client = useQueryClient();
  const list = useInfiniteQuery({
    queryKey: ['crm-records', query, sort], initialPageParam: undefined,
    queryFn: ({ pageParam }) => base44.entities.CRMOpportunity.filter(query, { sort, limit: 25, cursor: pageParam }),
    getNextPageParam: page => page.has_more ? page.next_cursor : undefined,
  });
  const total = useQuery({ queryKey: ['crm-count', query], queryFn: () => base44.entities.CRMOpportunity.count(query) });
  useEffect(() => base44.entities.CRMOpportunity.subscribe(() => {
    client.invalidateQueries({ queryKey: ['crm-records'] });
    client.invalidateQueries({ queryKey: ['crm-count'] });
    client.invalidateQueries({ queryKey: ['crm-dashboard'] });
  }), [client]);
  return { rows: list.data?.pages.flatMap(page => page.items) || [], total: total.data, loading: list.isPending, error: list.error || total.error, more: list.hasNextPage, loadingMore: list.isFetchingNextPage, loadMore: list.fetchNextPage, refresh: () => Promise.all([list.refetch(), total.refetch()]) };
}