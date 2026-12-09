import type { Tab } from "#/routes/(keysets)/(explore)/-constants";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import type { createClient } from "#/shared/lib/supabase";

export type { KeysetResultPage as ExploreKeysetPage } from "#/routes/(keysets)/-result-queries";

export function exploreKeysetsAccountKey(accountId: string | null) {
  return ["explore-keysets", accountId] as const;
}

export function exploreKeysetsOptions(
  supabase: ReturnType<typeof createClient>,
  accountId: string | null,
  tab: Tab,
  sort: SortSelection<KeysetSortBy>,
  groupBy: KeysetGrouping,
  profiles?: ReadonlyArray<string>,
  regions?: ReadonlyArray<string>,
  vendors?: ReadonlyArray<string>,
  shipped?: boolean,
  cherry?: boolean,
) {
  return keysetResultsOptions(supabase, exploreKeysetsAccountKey(accountId), {
    tab,
    sort,
    groupBy,
    profiles,
    regions,
    vendors,
    shipped,
    cherry,
  });
}
