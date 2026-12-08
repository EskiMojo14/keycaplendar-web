import { queryOptions } from "@tanstack/react-query";

import type { SortSelection } from "#/shared/components/sort-modal";
import { searchKeysetsQuery } from "#/shared/lib/keysets";
import type { createClient } from "#/shared/lib/supabase";

import type { SearchSortBy } from "./-sort-constants";

export const searchResultLimit = 24;

export function favouriteKeysetsAccountOptions(accountId: string | null) {
  return queryOptions({ queryKey: ["keyset-favourites", accountId] });
}

export function favouriteKeysetsOptions(
  supabase: ReturnType<typeof createClient>,
  accountId: string,
  keysetIds: Array<string>,
) {
  return queryOptions({
    queryKey: [...favouriteKeysetsAccountOptions(accountId).queryKey, keysetIds],
    retry: 1,
    queryFn: async ({ signal }) => {
      const { data, error } = await supabase
        .from("user_keysets")
        .select("keyset_id")
        .eq("user_id", accountId)
        .eq("category", "favorites")
        .in("keyset_id", keysetIds)
        .abortSignal(signal);
      if (error) {
        if (!signal.aborted) console.error("Could not load favourites.", error);
        throw error;
      }
      return data.map(({ keyset_id }) => keyset_id);
    },
  });
}

export function keysetSearchOptions(
  supabase: ReturnType<typeof createClient>,
  searchTerm: string,
  limit: number,
  sort: SortSelection<SearchSortBy>,
) {
  // The public catalogue cache depends on the query and limit, not the transport client.
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  return queryOptions({
    queryKey: ["keyset-search", searchTerm, limit, sort.sortBy, sort.sortDir],
    retry: 1,
    queryFn: async ({ signal }) => {
      let query = searchKeysetsQuery(supabase, searchTerm);
      const ascending = sort.sortDir === "asc";
      if (sort.sortBy === "name") {
        query = query.order("profile", { ascending }).order("colorway", { ascending });
      } else if (sort.sortBy !== "relevance") {
        query = query.order(sort.sortBy, { ascending, nullsFirst: false });
      }
      if (sort.sortBy !== "relevance") query = query.order("id", { ascending: true });
      const { data, error } = await query.limit(limit).abortSignal(signal);
      if (error) {
        if (!signal.aborted) console.error("Could not load keyset search results.", error);
        throw error;
      }
      return data;
    },
  });
}
