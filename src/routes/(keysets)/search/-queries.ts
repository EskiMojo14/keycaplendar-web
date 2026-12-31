import { queryOptions } from "@tanstack/react-query";

import type { KeysetGrouping, KeysetRecordDate } from "#/routes/(keysets)/-components/keyset-group";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
import { promiseAllKeyed } from "#/utils";
import type { AppSupabaseClient } from "#types/supabase";

import type { SearchSortBy } from "./-sort-constants";

export const searchResultLimit = 24;

export function keysetSearchAccountKey(accountId: string | null) {
  return [keysetQueryRoots.search, accountId] as const;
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

const recentKeysetLimit = 10;
const recentKeysetColumns =
  "id, profile, non_default_material, colorway, revision, thumbnail, square_thumbnail, seed_color, created_at, updated_at, keyset_colors(system_name, color_code, is_primary, is_accent, ...colors(hex))";

async function loadRecentKeysets(
  supabase: AppSupabaseClient,
  sortBy: KeysetRecordDate,
  limit: number,
  signal: AbortSignal,
) {
  const { data } = await supabase
    .rpc("keyset_results", { p_sort_by: sortBy, p_sort_dir: "desc" })
    .select(recentKeysetColumns)
    .limit(limit)
    .abortSignal(signal)
    .throwOnError();
  return data;
}

export type RecentKeyset = Awaited<ReturnType<typeof loadRecentKeysets>>[number];

export interface RecentKeysetSections {
  added: ReadonlyArray<RecentKeyset>;
  updated: ReadonlyArray<RecentKeyset>;
}

/** The sets added most recently, and the others updated most recently. */
export function recentKeysetsOptions(supabase: AppSupabaseClient, accountId: string | null) {
  // The client lasts as long as the query cache.
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  return queryOptions({
    queryKey: [...keysetSearchAccountKey(accountId), "recent"],
    retry: 1,
    queryFn: async ({ signal }): Promise<RecentKeysetSections> => {
      const { added, updated } = await promiseAllKeyed({
        added: loadRecentKeysets(supabase, "created_at", recentKeysetLimit, signal),
        // Enough to fill the list when every added set was also the last to be updated.
        updated: loadRecentKeysets(supabase, "updated_at", recentKeysetLimit * 2, signal),
      });
      const addedIds = new Set(added.map(({ id }) => id));
      return {
        added,
        updated: updated.filter(({ id }) => !addedIds.has(id)).slice(0, recentKeysetLimit),
      };
    },
  });
}
