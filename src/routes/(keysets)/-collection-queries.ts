import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import { collectionKeysetsAccountKey } from "#/shared/lib/keysets/collections";
import type { AppSupabaseClient } from "#types/supabase";

interface CollectionResultsOptions {
  supabase: AppSupabaseClient;
  accountId: string | null;
  /** One of the account's own collections by its short ID, or anyone's by its share token. */
  source: { collection: string } | { shareToken: string };
  sort: SortSelection<KeysetSortBy>;
  groupBy: KeysetGrouping;
}

export function collectionResultsOptions({
  supabase,
  accountId,
  source,
  sort,
  groupBy,
}: CollectionResultsOptions) {
  return keysetResultsOptions(supabase, collectionKeysetsAccountKey(accountId), {
    ...source,
    sort,
    groupBy,
  });
}
