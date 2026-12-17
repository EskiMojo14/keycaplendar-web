import { noop, QueryClient } from "@tanstack/react-query";
import type { QueryExecuteOptions, QueryKey } from "@tanstack/react-query";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 minutes
      },
    },
  });
}

type BackgroundRefreshOptions<TData, TQueryKey extends QueryKey> = QueryExecuteOptions<
  TData,
  Error,
  TData,
  TData,
  TQueryKey
>;

/**
 * Resolves with cached data without waiting for stale data to refresh, and refreshes it in the
 * background instead. Use it for data that every navigation reads, so a stale entry never blocks
 * navigation on a request. Missing or explicitly invalidated data is still awaited, so
 * invalidating a query and then the router continues to deliver fresh data.
 */
export async function queryWithBackgroundRefresh<TData, TQueryKey extends QueryKey>(
  queryClient: QueryClient,
  options: BackgroundRefreshOptions<TData, TQueryKey>,
): Promise<TData> {
  const state = queryClient.getQueryState<TData>(options.queryKey);
  if (state?.data === undefined || state.isInvalidated) return queryClient.query(options);

  // Honours the options' stale time; a failed refresh keeps the cached data for the next read.
  void queryClient.query(options).catch(noop);
  return state.data;
}
