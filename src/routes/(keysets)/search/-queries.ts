import { queryOptions } from "@tanstack/react-query";

import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import { keysetQueryRoots } from "#/shared/lib/keyset-query-keys";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient } from "#types/supabase";

import type { SearchSortBy } from "./-sort-constants";

export const searchResultLimit = 24;
export const favouriteKeysetsBatchSize = 100;

export function keysetSearchAccountKey(accountId: string | null) {
  return [keysetQueryRoots.search, accountId] as const;
}

export function favouriteKeysetsAccountOptions(accountId: string | null) {
  return queryOptions({ queryKey: ["keyset-favourites", accountId] });
}

export function favouriteKeysetsOptions(
  supabase: AppSupabaseClient,
  accountId: string,
  keysetIds: Array<string>,
) {
  const sortedKeysetIds = keysetIds.toSorted();
  return queryOptions({
    queryKey: [...favouriteKeysetsAccountOptions(accountId).queryKey, sortedKeysetIds],
    retry: 1,
    queryFn: async ({ signal }) => {
      const requests: Record<number, Promise<Array<string>>> = {};
      // Bound both the URL length and response size as infinite results accumulate.
      for (let offset = 0; offset < sortedKeysetIds.length; offset += favouriteKeysetsBatchSize) {
        const batch = sortedKeysetIds.slice(offset, offset + favouriteKeysetsBatchSize);
        requests[offset] = (async () => {
          const { data, error } = await supabase
            .from("user_keysets")
            .select("keyset_id")
            .eq("user_id", accountId)
            .eq("category", "favorites")
            .in("keyset_id", batch)
            .abortSignal(signal);
          if (error) {
            if (!signal.aborted) console.error("Could not load favourites.", error);
            throw error;
          }
          return data.map(({ keyset_id }) => keyset_id);
        })();
      }
      const batches = await promiseAllKeyed(requests);
      return Object.values(batches).flat();
    },
  });
}

interface KeysetSearchOptions {
  supabase: AppSupabaseClient;
  accountId: string | null;
  searchTerm: string;
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
  pageSize?: number;
}

export function keysetSearchOptions({
  supabase,
  accountId,
  searchTerm,
  sort,
  groupBy,
  pageSize = searchResultLimit,
}: KeysetSearchOptions) {
  return keysetResultsOptions(
    supabase,
    keysetSearchAccountKey(accountId),
    { query: searchTerm, sort, groupBy },
    pageSize,
  );
}
