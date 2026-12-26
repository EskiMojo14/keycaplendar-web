import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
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
