import { infiniteQueryOptions } from "@tanstack/react-query";
import * as v from "valibot";

import { colourValueSchema, type ColourMatch } from "#/routes/(keysets)/(explore)/-colour-filter";
import type { Tab } from "#/routes/(keysets)/(explore)/-constants";
import {
  keysetGroups,
  type KeysetGridEntry,
  type KeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import * as copy from "#/routes/(keysets)/-components/keyset-sort-copy";
import type { SearchSortBy } from "#/routes/(keysets)/search/-sort-constants";
import type { SortSelection } from "#/shared/components/sort-modal";
import { keysetColumns } from "#/shared/lib/keysets";
import type { UserKeysetCategory } from "#/shared/lib/keysets/saved";
import type { AppSupabaseClient } from "#types/supabase";

export interface KeysetResultPage {
  entries: Array<KeysetGridEntry>;
  next: number | undefined;
}

interface KeysetResultSelection {
  sort: SortSelection<SearchSortBy>;
  groupBy: KeysetGrouping;
  tab?: Tab;
  query?: string;
  category?: UserKeysetCategory;
  /** The short ID of one of the account's own collections. */
  collection?: string;
  /** The token from a collection's share link. */
  shareToken?: string;
  profiles?: ReadonlyArray<string>;
  excludeProfiles?: boolean;
  materials?: ReadonlyArray<string>;
  excludeMaterials?: boolean;
  manufacturers?: ReadonlyArray<string>;
  excludeManufacturers?: boolean;
  regions?: ReadonlyArray<string>;
  excludeRegions?: boolean;
  vendors?: ReadonlyArray<string>;
  excludeVendors?: boolean;
  designers?: ReadonlyArray<string>;
  excludeDesigners?: boolean;
  shipped?: boolean;
  /** Keeps only Cherry profiles when `true`, and leaves them out when `false`. */
  cherry?: boolean;
  colours?: ReadonlyArray<string>;
  colourMatch?: ColourMatch;
}

/** The query key of a page of results, which holds everything needed to query it again. */
export type KeysetResultsKey = readonly [
  root: string,
  accountId: string | null,
  selection: KeysetResultSelection,
  pageSize: number,
];

declare module "@tanstack/react-router" {
  interface HistoryState {
    /** The results a keyset's details were opened from. */
    keysetResults?: KeysetResultsKey;
  }
}

export function keysetResultsOptions(
  supabase: AppSupabaseClient,
  accountKey: readonly [string, string | null],
  selection: KeysetResultSelection,
  pageSize = 24,
) {
  return infiniteQueryOptions({
    queryKey: [...accountKey, selection, pageSize] satisfies KeysetResultsKey,
    initialPageParam: 0,
    retry: 1,
    queryFn: async ({ pageParam, signal }): Promise<KeysetResultPage> => {
      const {
        groupBy,
        sort,
        tab,
        query,
        category,
        collection,
        shareToken,
        profiles,
        excludeProfiles,
        materials,
        excludeMaterials,
        manufacturers,
        excludeManufacturers,
        regions,
        excludeRegions,
        vendors,
        excludeVendors,
        designers,
        excludeDesigners,
        shipped,
        cherry,
        colours,
        colourMatch,
      } = selection;
      const { data, error } = await supabase
        .rpc("keyset_results", {
          p_group_by: groupBy,
          p_sort_by: sort.sortBy,
          p_sort_dir: sort.sortDir,
          p_tab: tab,
          p_query: query,
          p_category: category,
          p_collection: collection,
          p_share_token: shareToken,
          p_profiles: profiles ? [...profiles] : undefined,
          p_exclude_profiles: excludeProfiles,
          p_materials: materials ? [...materials] : undefined,
          p_exclude_materials: excludeMaterials,
          p_manufacturers: manufacturers ? [...manufacturers] : undefined,
          p_exclude_manufacturers: excludeManufacturers,
          p_regions: regions ? [...regions] : undefined,
          p_exclude_regions: excludeRegions,
          p_vendors: vendors ? [...vendors] : undefined,
          p_exclude_vendors: excludeVendors,
          p_designers: designers ? [...designers] : undefined,
          p_exclude_designers: excludeDesigners,
          p_shipped: shipped,
          p_cherry: cherry,
          p_colours: colours?.map((colour) => v.parse(colourValueSchema, colour)),
          p_colour_match: colourMatch,
        })
        .select(keysetColumns)
        .range(pageParam, pageParam + pageSize)
        .abortSignal(signal);
      if (error) {
        if (!signal.aborted) console.error("Could not load keyset results.", error);
        throw error;
      }
      const recordDate =
        sort.sortBy === "created_at" || sort.sortBy === "updated_at" ? sort.sortBy : undefined;
      return {
        entries: data.slice(0, pageSize).map((keyset): KeysetGridEntry => {
          const groupCount = keyset.group_count;
          if (groupCount === null || !Number.isSafeInteger(groupCount) || groupCount < 1) {
            throw new Error(`Keyset ${keyset.id} is missing a valid group count.`);
          }
          if (groupBy === "none") return { keyset, recordDate, group: undefined, groupCount };
          if (groupBy === "vendor") {
            return {
              keyset,
              recordDate,
              group: keyset.group_value ?? copy.grouping.noVendor,
              groupCount,
            };
          }
          if (groupBy === "designer") {
            if (keyset.group_value === null) {
              throw new Error(`Keyset ${keyset.id} is missing its designer occurrence.`);
            }
            return { keyset, recordDate, group: keyset.group_value, groupCount };
          }
          const [group] = keysetGroups(keyset, groupBy);
          return { keyset, recordDate, group, groupCount };
        }),
        next: data.length > pageSize ? pageParam + pageSize : undefined,
      };
    },
    getNextPageParam: (page) => page.next,
  });
}

export function keysetResultsOptionsFromKey(
  supabase: AppSupabaseClient,
  [root, accountId, selection, pageSize]: KeysetResultsKey,
) {
  return keysetResultsOptions(supabase, [root, accountId], selection, pageSize);
}
