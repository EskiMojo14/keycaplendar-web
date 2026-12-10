import type { Query } from "@tanstack/react-query";

import type { Tab } from "#/routes/(keysets)/(explore)/-constants";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import type { createClient } from "#/shared/lib/supabase";
import type { UserKeysetCategory } from "#/shared/lib/user-keysets";

export type { KeysetResultPage as ExploreKeysetPage } from "#/routes/(keysets)/-result-queries";
export type ExploreSavedCategory = Extract<UserKeysetCategory, "favorites" | "bought">;

export function exploreKeysetsAccountKey(accountId: string | null) {
  return ["explore-keysets", accountId] as const;
}

export function exploreFavouriteResultsFilter(accountId: string) {
  return {
    queryKey: exploreKeysetsAccountKey(accountId),
    predicate: (query: Query) => {
      const selection = query.queryKey[2];
      return (
        typeof selection === "object" &&
        selection !== null &&
        "savedCategories" in selection &&
        Array.isArray(selection.savedCategories) &&
        selection.savedCategories.includes("favorites")
      );
    },
  };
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
  savedCategories?: ReadonlyArray<ExploreSavedCategory>,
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
    savedCategories,
  });
}
