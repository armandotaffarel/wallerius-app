import { useInfiniteQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
export default function useCrmPipelineRecords(query,total) {
  const result = useInfiniteQuery({
    queryKey:['crm-pipeline-records',query],initialPageParam:undefined,
    queryFn:({pageParam})=>base44.entities.CRMOpportunity.filter(query,{sort:'-updated_date',limit:25,cursor:pageParam}),
    getNextPageParam:page=>page.has_more?page.next_cursor:undefined,
  });
  return {rows:result.data?.pages.flatMap(page=>page.items)||[],total,loading:result.isPending,error:result.error,more:result.hasNextPage,loadingMore:result.isFetchingNextPage,loadMore:result.fetchNextPage,refresh:result.refetch};
}