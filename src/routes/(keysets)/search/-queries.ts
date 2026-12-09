import { queryOptions } from "@tanstack/react-query";

import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import type { createClient } from "#/shared/lib/supabase";
import { promiseAllKeyed } from "#/utils";

import type { SearchSortBy } from "./-sort-constants";

export const searchResultLimit = 24;
export const favouriteKeysetsBatchSize = 100;

export function keysetSearchAccountKey(accountId: string | null) {
  return ["keyset-search", accountId] as const;
}

export function favouriteKeysetsAccountOptions(accountId: string | null) {
  return queryOptions({ queryKey: ["keyset-favourites", accountId] });
}

export function favouriteKeysetsOptions(
  supabase: ReturnType<typeof createClient>,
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

export function keysetSearchOptions(
  supabase: ReturnType<typeof createClient>,
  accountId: string | null,
  searchTerm: string,
  sort: SortSelection<SearchSortBy>,
  groupBy: KeysetGrouping,
  pageSize = searchResultLimit,
) {
  return keysetResultsOptions(
    supabase,
    keysetSearchAccountKey(accountId),
    { query: searchTerm, sort, groupBy },
    pageSize,
  );
}
