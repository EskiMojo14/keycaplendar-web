import { queryOptions } from "@tanstack/react-query";

import { keysetQueryRoots } from "#/shared/lib/keyset-query-keys";
import { batchQuery } from "#/shared/lib/supabase-pagination";
import type { AppSupabaseClient, Database } from "#types/supabase";

import type { StatisticsGroupBy, StatisticsYearBounds } from "./-constants";

export interface StatisticsFilters {
  profiles?: Array<string>;
  cherry?: true;
  materials?: Array<string>;
  manufacturers?: Array<string>;
  regions?: Array<string>;
  excludeRegions?: true;
  vendors?: Array<string>;
  excludeVendors?: true;
  designers?: Array<string>;
  excludeDesigners?: true;
  shipped?: boolean;
}

export interface StatisticsSelection extends StatisticsFilters {
  /** The first anchor date included, as an ISO date, or `undefined` for no lower bound. */
  from?: string;
  /** The first anchor date excluded, as an ISO date, or `undefined` for no upper bound. */
  to?: string;
}

export type KeysetStatus = Database["public"]["Enums"]["keyset_status"];

export const statisticsQueryRoot = keysetQueryRoots.statistics;

function filterArgs({ from, to, ...filters }: StatisticsSelection) {
  return {
    p_from: from,
    p_to: to,
    p_profiles: filters.profiles,
    p_cherry: filters.cherry ?? false,
    p_materials: filters.materials,
    p_manufacturers: filters.manufacturers,
    p_regions: filters.regions,
    p_exclude_regions: filters.excludeRegions ?? false,
    p_vendors: filters.vendors,
    p_exclude_vendors: filters.excludeVendors ?? false,
    p_designers: filters.designers,
    p_exclude_designers: filters.excludeDesigners ?? false,
    p_shipped: filters.shipped,
  };
}

/** The years statistics can cover. They only change when sets are added or redated. */
export function statisticsYearBoundsOptions(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "year-bounds"] as const,
    queryFn: async ({ signal }): Promise<StatisticsYearBounds> => {
      const { data, error } = await supabase
        .rpc("statistics_year_bounds")
        .abortSignal(signal)
        .single();
      if (error) throw error;
      return { min: data.first_year, max: data.last_year };
    },
  });
}

export interface StatusCount {
  status: KeysetStatus;
  keysets: number;
}

export interface StatusGroup {
  value: string;
  keysets: number;
  statuses: Array<StatusCount>;
}

interface StatusOptions {
  supabase: AppSupabaseClient;
  selection: StatisticsSelection;
}

/** Sets per status across the whole selection. */
export function statusTotalsOptions({ supabase, selection }: StatusOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "status", "totals", selection] as const,
    queryFn: async ({ signal }): Promise<Array<StatusCount>> => {
      const { data, error } = await supabase
        .rpc("statistics_status", filterArgs(selection))
        .abortSignal(signal);
      if (error) throw error;
      return data.map(({ status, keysets }) => ({ status, keysets }));
    },
  });
}

interface StatusGroupsOptions extends StatusOptions {
  groupBy: StatisticsGroupBy;
}

/** Sets per status for every group, largest first. */
export function statusGroupsOptions({ supabase, selection, groupBy }: StatusGroupsOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "status", "groups", groupBy, selection] as const,
    queryFn: async ({ signal }): Promise<Array<StatusGroup>> => {
      // Each group has a row per status, so a large catalogue passes the Data API's row limit.
      const query = supabase
        .rpc("statistics_status", { ...filterArgs(selection), p_group_by: groupBy })
        .order("group_keysets", { ascending: false })
        .order("group_value")
        .order("status");
      const data = await batchQuery(query, signal);
      const groups = Map.groupBy(data, (row) => row.group_value);
      return Array.from(groups, ([value, rows]) => ({
        value: value ?? "",
        keysets: rows[0]?.group_keysets ?? 0,
        statuses: rows.map(({ status, keysets }) => ({ status, keysets })),
      }));
    },
  });
}
