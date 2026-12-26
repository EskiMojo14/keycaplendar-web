import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import type { UserKeysetCategory } from "#/shared/lib/keysets/saved";
import { savedSetsAccountKey } from "#/shared/lib/keysets/saved-queries";
import type { AppSupabaseClient } from "#types/supabase";

interface SavedSetsOptions {
  supabase: AppSupabaseClient;
  accountId: string;
  category: UserKeysetCategory;
  sort: SortSelection<KeysetSortBy>;
  groupBy: KeysetGrouping;
}

export function savedSetsOptions({
  supabase,
  accountId,
  category,
  sort,
  groupBy,
}: SavedSetsOptions) {
  return keysetResultsOptions(supabase, savedSetsAccountKey(accountId), {
    category,
    sort,
    groupBy,
  });
}
