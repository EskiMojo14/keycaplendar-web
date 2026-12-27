import { queryOptions, type Query } from "@tanstack/react-query";

import type { ColourMatch } from "#/routes/(keysets)/(explore)/-colour-filter";
import type { Tab } from "#/routes/(keysets)/(explore)/-constants";
import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { keysetResultsOptions } from "#/routes/(keysets)/-result-queries";
import type { SortSelection } from "#/shared/components/sort-modal";
import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
import type { UserKeysetCategory } from "#/shared/lib/keysets/saved";
import { sortByRainbow } from "#/shared/lib/palette/rainbow";
import { batchQuery } from "#/shared/lib/supabase/pagination";
import type { AppSupabaseClient } from "#types/supabase";

export type { KeysetResultPage as ExploreKeysetPage } from "#/routes/(keysets)/-result-queries";
export type ExploreSavedCategory = Extract<UserKeysetCategory, "favorites" | "bought">;

export const catalogueFilterOptionsKey = "explore-filter-options";

export function catalogueColourOptions(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: [catalogueFilterOptionsKey, "colours"],
    queryFn: async ({ signal }) => {
      const query = supabase
        .from("colors")
        .select("system_name, code, hex, keyset_colors!inner()")
        .order("system_name")
        .order("code");
      const colours = await batchQuery(query, signal);
      // Keep systems alphabetical, with each system's colours in rainbow order.
      const systems = Map.groupBy(colours, (colour) => colour.system_name);
      return Array.from(systems.values(), sortByRainbow)
        .flat()
        .map(({ system_name, code, hex }) => ({
          value: JSON.stringify([system_name, code]),
          label: code,
          group: system_name,
          hex,
        }));
    },
  });
}

export type FilterKind =
  | "designers"
  | "manufacturers"
  | "materials"
  | "profiles"
  | "regions"
  | "vendors";

export function catalogueFilterOptions(supabase: AppSupabaseClient, kind: FilterKind) {
  return queryOptions({
    queryKey: [catalogueFilterOptionsKey, kind],
    queryFn: async ({ signal }) => {
      if (kind === "profiles") {
        const query = supabase
          .from("profiles")
          .select("name, cherry, keysets!inner()")
          .order("name");
        const data = await batchQuery(query, signal);
        return data.map(({ name, cherry }) => ({ value: name, label: name, cherry }));
      }
      if (kind === "materials") {
        // Sets also take their profile's default material, so list every material.
        const query = supabase.from("materials").select("name").order("name");
        const data = await batchQuery(query, signal);
        return data.map(({ name }) => ({ value: name, label: name }));
      }
      if (kind === "manufacturers") {
        // Sets also take their profile's default manufacturer, so list every manufacturer.
        const query = supabase.from("manufacturers").select("name").order("name");
        const data = await batchQuery(query, signal);
        return data.map(({ name }) => ({ value: name, label: name }));
      }
      if (kind === "designers") {
        const query = supabase
          .from("designers")
          .select("username, designs!inner()")
          .order("username");
        const data = await batchQuery(query, signal);
        return data.map(({ username }) => ({ value: username, label: username }));
      }
      if (kind === "vendors") {
        const query = supabase.from("vendors").select("name, listings!inner()").order("name");
        const data = await batchQuery(query, signal);
        return data.map(({ name }) => ({ value: name, label: name }));
      }
      const { data, error } = await supabase.rpc("listing_regions").abortSignal(signal);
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

interface ExploreKeysetsOptions {
  supabase: AppSupabaseClient;
  accountId: string | null;
  tab: Tab;
  sort: SortSelection<KeysetSortBy>;
  groupBy: KeysetGrouping;
  profiles?: ReadonlyArray<string>;
  materials?: ReadonlyArray<string>;
  regions?: ReadonlyArray<string>;
  vendors?: ReadonlyArray<string>;
  designers?: ReadonlyArray<string>;
  shipped?: boolean;
  cherry?: boolean;
  savedCategories?: ReadonlyArray<ExploreSavedCategory>;
  excludeProfiles?: boolean;
  excludeMaterials?: boolean;
  excludeDesigners?: boolean;
  excludeRegions?: boolean;
  excludeVendors?: boolean;
  colours?: ReadonlyArray<string>;
  colourMatch?: ColourMatch;
}

export function exploreKeysetsOptions({
  supabase,
  accountId,
  ...selection
}: ExploreKeysetsOptions) {
  return keysetResultsOptions(supabase, exploreKeysetsAccountKey(accountId), selection);
}
