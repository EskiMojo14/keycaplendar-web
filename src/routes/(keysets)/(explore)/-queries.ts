import { queryOptions, type Query } from "@tanstack/react-query";

import type { Tab } from "#/routes/(keysets)/(explore)/-constants";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import { keysetQueryRoots } from "#/shared/lib/keyset-query-keys";
import { batchQuery } from "#/shared/lib/supabase-pagination";
import type { UserKeysetCategory } from "#/shared/lib/user-keysets";
import type { AppSupabaseClient } from "#types/supabase";

export type { KeysetResultPage as ExploreKeysetPage } from "#/routes/(keysets)/-result-queries";
export type ExploreSavedCategory = Extract<UserKeysetCategory, "favorites" | "bought">;

export function catalogueColourOptions(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["explore-filter-options", "colours"],
    queryFn: async ({ signal }) => {
      const query = supabase
        .from("colors")
        .select("system_name, code, hex")
        .order("system_name")
        .order("code");
      const colours = await batchQuery(query, signal);
      return colours.map(({ system_name, code, hex }) => ({
        value: JSON.stringify([system_name, code]),
        label: code,
        group: system_name,
        hex,
      }));
    },
  });
}

export type FilterKind = "designers" | "profiles" | "regions" | "vendors";

export function catalogueFilterOptions(supabase: AppSupabaseClient, kind: FilterKind) {
  return queryOptions({
    queryKey: ["explore-filter-options", kind],
    queryFn: async ({ signal }) => {
      if (kind === "profiles") {
        const { data, error } = await supabase
          .from("profiles")
          .select("name, cherry")
          .order("name")
          .abortSignal(signal);
        if (error) {
          if (!signal.aborted) console.error("Could not load profiles.", error);
          throw error;
        }
        return data.map(({ name, cherry }) => ({ value: name, label: name, cherry }));
      }
      const optionsQuery =
        kind === "designers"
          ? supabase.rpc("catalogue_designers")
          : supabase.rpc(kind === "regions" ? "listing_regions" : "listing_vendors");
      const { data, error } = await optionsQuery.abortSignal(signal);
      if (error) {
        if (!signal.aborted) console.error(`Could not load ${kind}.`, error);
        throw error;
      }
      return data.map((name) => ({ value: name, label: name }));
    },
  });
}

export function exploreKeysetsAccountKey(accountId: string | null) {
  return [keysetQueryRoots.explore, accountId] as const;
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
  supabase: AppSupabaseClient,
  accountId: string | null,
  tab: Tab,
  sort: SortSelection<KeysetSortBy>,
  groupBy: KeysetGrouping,
  profiles?: ReadonlyArray<string>,
  regions?: ReadonlyArray<string>,
  vendors?: ReadonlyArray<string>,
  designers?: ReadonlyArray<string>,
  shipped?: boolean,
  cherry?: boolean,
  savedCategories?: ReadonlyArray<ExploreSavedCategory>,
  excludeDesigners?: boolean,
  excludeRegions?: boolean,
  excludeVendors?: boolean,
  colours?: ReadonlyArray<string>,
  everyColour?: boolean,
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
    designers,
    excludeDesigners,
    excludeRegions,
    excludeVendors,
    colours,
    everyColour,
  });
}
