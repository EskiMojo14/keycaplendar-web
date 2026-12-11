import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import { savedSetsAccountKey } from "#/shared/lib/user-keyset-queries";
import type { UserKeysetCategory } from "#/shared/lib/user-keysets";
import type { AppSupabaseClient } from "#types/supabase";

export function savedSetsOptions(
  supabase: AppSupabaseClient,
  accountId: string,
  category: UserKeysetCategory,
  sort: SortSelection<KeysetSortBy>,
  groupBy: KeysetGrouping,
) {
  return keysetResultsOptions(supabase, savedSetsAccountKey(accountId), {
    category,
    sort,
    groupBy,
  });
}
