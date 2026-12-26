import { noop, QueryClient } from "@tanstack/react-query";
import type { InferDataFromTag, QueryExecuteOptions, QueryKey } from "@tanstack/react-query";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 minutes
      },
    },
  });
}

type QueryOptions<TData, TQueryKey extends QueryKey> = QueryExecuteOptions<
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
  options: QueryOptions<TData, TQueryKey>,
): Promise<TData> {
  const state = queryClient.getQueryState<TData>(options.queryKey);
  if (state?.data === undefined || state.isInvalidated) return queryClient.query(options);

  // Honours the options' stale time; a failed refresh keeps the cached data for the next read.
  void queryClient.query(options).catch(noop);
  return state.data;
}

/** Clears a settled failure that left no data, so the next read fetches instead of throwing it. */
export function resetFailedQuery(queryClient: QueryClient, queryKey: QueryKey) {
  const state = queryClient.getQueryState(queryKey);
  if (state?.status === "error" && state.data === undefined && state.fetchStatus === "idle") {
    void queryClient.resetQueries({ queryKey, exact: true }).catch(noop);
  }
}

/**
 * Starts loading a query that a suspense hook reads later, without waiting for it or reporting
 * failures. A hook that joins the request can't add its own retries, so the browser retries here as
 * often as the hook would. The server doesn't retry, as that would hold up the response, but clears
 * the failure so that the hook fetches again.
 */
export function preloadQuery<TData, TQueryKey extends QueryKey>(
  queryClient: QueryClient,
  options: QueryOptions<TData, TQueryKey>,
) {
  const isServer = typeof window === "undefined";
  void queryClient
    .query({ ...options, staleTime: "static", retry: isServer ? false : 3 })
    .catch(() => {
      if (isServer) resetFailedQuery(queryClient, options.queryKey);
    });
}

/**
 * Reads cached data for a render that suspends on the query itself. The suspense hook would throw
 * the error of a failed preload without fetching again, so a failure without data is reset for the
 * hook to fetch.
 */
export function getQueryDataForRender<TTaggedQueryKey extends QueryKey>(
  queryClient: QueryClient,
  queryKey: TTaggedQueryKey,
): InferDataFromTag<unknown, TTaggedQueryKey> | undefined {
  resetFailedQuery(queryClient, queryKey);
  return queryClient.getQueryData(queryKey);
}
