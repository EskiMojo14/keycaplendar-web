import { queryOptions } from "@tanstack/react-query";

import { naturalCollator } from "#/shared/lib/intl/collators";
import { keysetQueryRoots } from "#/shared/lib/keysets/query-keys";
import { batchQuery } from "#/shared/lib/supabase/pagination";
import type { AppSupabaseClient, Database } from "#types/supabase";

import type {
  DurationMeasure,
  StatisticsGroupBy,
  StatisticsYearBounds,
  TimelineCategory,
} from "./-constants";

export interface StatisticsFilters {
  profiles?: Array<string>;
  excludeProfiles?: true;
  /** Keeps only Cherry profiles when `true`, and leaves them out when `false`. */
  cherry?: boolean;
  materials?: Array<string>;
  excludeMaterials?: true;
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
    p_exclude_profiles: filters.excludeProfiles,
    p_cherry: filters.cherry,
    p_materials: filters.materials,
    p_exclude_materials: filters.excludeMaterials,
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

export interface TimelineMonth {
  /** The first day of the month, as an ISO date. */
  month: string;
  keysets: number;
}

export interface Timeline {
  months: Array<TimelineMonth>;
  /** Sets whose date is only known to the quarter or year, so they have no month. */
  undated: number;
}

interface TimelineOptions {
  supabase: AppSupabaseClient;
  selection: StatisticsSelection;
  category: TimelineCategory;
}

/** Sets per month of their interest check or group buy launch. Months without sets are absent. */
export function timelineOptions({ supabase, selection, category }: TimelineOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "timeline", category, selection] as const,
    queryFn: async ({ signal }): Promise<Timeline> => {
      // Every month since the earliest set can pass the Data API's row limit, so fetch every page.
      const data = await batchQuery(
        supabase.rpc("statistics_timeline", { ...filterArgs(selection), p_category: category }),
        signal,
      );
      const months: Array<TimelineMonth> = [];
      let undated = 0;
      // The generated types miss that undated sets come back without a month.
      for (const { month, keysets } of data as Array<{ month: string | null; keysets: number }>) {
        if (month === null) undated += keysets;
        else months.push({ month, keysets });
      }
      return { months, undated };
    },
  });
}

export interface TimelineGroupMonth {
  /** The first day of the month, as an ISO date. */
  month: string;
  /** The group, or `null` for the groups after the largest `limit`. */
  group: string | null;
  keysets: number;
}

interface TimelineGroupsOptions extends TimelineOptions {
  groupBy: StatisticsGroupBy;
  /** Names only this many of the largest groups, or every group when absent. */
  limit?: number;
}

/** Sets per month for each group. Sets without a month are left out. */
export function timelineGroupsOptions({
  supabase,
  selection,
  category,
  groupBy,
  limit,
}: TimelineGroupsOptions) {
  return queryOptions({
    queryKey: [
      statisticsQueryRoot,
      "timeline",
      category,
      groupBy,
      limit ?? null,
      selection,
    ] as const,
    queryFn: async ({ signal }): Promise<Array<TimelineGroupMonth>> => {
      // A row per group and month passes the Data API's row limit, so fetch every page.
      const data = await batchQuery(
        supabase.rpc("statistics_timeline", {
          ...filterArgs(selection),
          p_category: category,
          p_group_by: groupBy,
          p_limit: limit,
        }),
        signal,
      );
      // The generated types miss that months and groups can be absent.
      const rows = data as Array<{
        month: string | null;
        group_value: string | null;
        keysets: number;
      }>;
      return rows.flatMap(({ month, group_value, keysets }) =>
        month === null ? [] : [{ month, group: group_value, keysets }],
      );
    },
  });
}

/** Measured durations: days for GB length, months for the other measures. */
export interface Durations {
  /** Each measured set's duration, shortest first. */
  durations: Array<number>;
  /** Sets that can't be measured, such as launches known only to the quarter. */
  unmeasured: number;
}

interface DurationOptions {
  supabase: AppSupabaseClient;
  selection: StatisticsSelection;
  measure: DurationMeasure;
}

// The generated types miss that sets that can't be measured come back without a duration.
interface DurationRow {
  group_value: string | null;
  duration: number | null;
}

const ascending = (a: number, b: number) => a - b;

/** How long each set took, for the whole selection. */
export function durationOptions({ supabase, selection, measure }: DurationOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "duration", measure, selection] as const,
    queryFn: async ({ signal }): Promise<Durations> => {
      // A row per set can pass the Data API's row limit, so fetch every page.
      const rows = await batchQuery(
        supabase.rpc("statistics_durations", { ...filterArgs(selection), p_measure: measure }),
        signal,
      );
      const durations: Array<number> = [];
      let unmeasured = 0;
      for (const { duration } of rows as Array<DurationRow>) {
        if (duration === null) unmeasured++;
        else durations.push(duration);
      }
      return { durations: durations.toSorted(ascending), unmeasured };
    },
  });
}

export interface DurationGroup {
  value: string;
  /** Each measured set's duration, shortest first. */
  durations: Array<number>;
}

interface DurationGroupsOptions extends DurationOptions {
  groupBy: StatisticsGroupBy;
}

/** How long each set took in every group, largest group first. Unmeasured sets are left out. */
export function durationGroupsOptions({
  supabase,
  selection,
  measure,
  groupBy,
}: DurationGroupsOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "duration", measure, groupBy, selection] as const,
    queryFn: async ({ signal }): Promise<Array<DurationGroup>> => {
      const fetched = await batchQuery(
        supabase.rpc("statistics_durations", {
          ...filterArgs(selection),
          p_measure: measure,
          p_group_by: groupBy,
        }),
        signal,
      );
      const measured = (fetched as Array<DurationRow>).filter(
        (row): row is { group_value: string; duration: number } =>
          row.group_value !== null && row.duration !== null,
      );
      return Array.from(
        Map.groupBy(measured, (row) => row.group_value),
        ([value, rows]) => ({
          value,
          durations: rows.map((row) => row.duration).toSorted(ascending),
        }),
      ).toSorted(
        (a, b) =>
          b.durations.length - a.durations.length || naturalCollator.compare(a.value, b.value),
      );
    },
  });
}

export interface ShippedMonth {
  /** The first day of the GB-end month, as an ISO date. */
  month: string;
  shipped: number;
  unshipped: number;
}

export interface Shipped {
  /** Every month from the first GB end to the last, including empty ones. */
  months: Array<ShippedMonth>;
  shipped: number;
  unshipped: number;
  /** Sets without a GB end, which no month shows. */
  noEnd: number;
  /** Cancelled sets, which no other count includes. */
  cancelled: number;
}

// The generated types miss that sets without a GB end, and every grouped row, have no month, and
// that cancelled sets are neither shipped nor unshipped.
interface ShippedRow {
  month: string | null;
  group_value: string | null;
  shipped: boolean | null;
  keysets: number;
}

interface ShippedOptions {
  supabase: AppSupabaseClient;
  selection: StatisticsSelection;
}

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

/** How many sets have shipped, by GB-end month. */
export function shippedOptions({ supabase, selection }: ShippedOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "shipped", selection] as const,
    queryFn: async ({ signal }): Promise<Shipped> => {
      const rows = (await batchQuery(
        supabase.rpc("statistics_shipped", filterArgs(selection)),
        signal,
      )) as Array<ShippedRow>;
      const counts = new Map<string, ShippedMonth>();
      const totals = { shipped: 0, unshipped: 0, noEnd: 0, cancelled: 0 };
      let first: string | undefined;
      let last: string | undefined;
      for (const row of rows) {
        if (row.shipped === null) {
          totals.cancelled += row.keysets;
          continue;
        }
        totals[row.shipped ? "shipped" : "unshipped"] += row.keysets;
        if (row.month === null) {
          totals.noEnd += row.keysets;
          continue;
        }
        const { month } = row;
        if (!first || month < first) first = month;
        if (!last || month > last) last = month;
        const entry = counts.get(month) ?? { month, shipped: 0, unshipped: 0 };
        entry[row.shipped ? "shipped" : "unshipped"] += row.keysets;
        counts.set(month, entry);
      }
      const months: Array<ShippedMonth> = [];
      if (first && last) {
        const date = new Date(first);
        for (let month = first; month <= last; month = isoDate(date)) {
          months.push(counts.get(month) ?? { month, shipped: 0, unshipped: 0 });
          date.setUTCMonth(date.getUTCMonth() + 1);
        }
      }
      return { months, ...totals };
    },
  });
}

export interface ShippedGroup {
  value: string;
  shipped: number;
  unshipped: number;
}

interface ShippedGroupsOptions extends ShippedOptions {
  groupBy: StatisticsGroupBy;
}

/** How many sets have shipped in every group, largest group first. */
export function shippedGroupsOptions({ supabase, selection, groupBy }: ShippedGroupsOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "shipped", groupBy, selection] as const,
    queryFn: async ({ signal }): Promise<Array<ShippedGroup>> => {
      const rows = (await batchQuery(
        supabase.rpc("statistics_shipped", { ...filterArgs(selection), p_group_by: groupBy }),
        signal,
      )) as Array<ShippedRow>;
      const groups = new Map<string, ShippedGroup>();
      for (const row of rows) {
        if (row.group_value === null) continue;
        const group = groups.get(row.group_value) ?? {
          value: row.group_value,
          shipped: 0,
          unshipped: 0,
        };
        group[row.shipped ? "shipped" : "unshipped"] += row.keysets;
        groups.set(row.group_value, group);
      }
      return [...groups.values()].toSorted(
        (a, b) =>
          b.shipped + b.unshipped - (a.shipped + a.unshipped) ||
          naturalCollator.compare(a.value, b.value),
      );
    },
  });
}

interface ListingStatisticsOptions {
  supabase: AppSupabaseClient;
  selection: StatisticsSelection;
}

export interface RegionCount {
  region: string;
  keysets: number;
  vendors: number;
}

/** Sets and vendors in each listing region the filters match, the most sets first. */
export function regionsOptions({ supabase, selection }: ListingStatisticsOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "regions", selection] as const,
    queryFn: async ({ signal }): Promise<Array<RegionCount>> =>
      await batchQuery(supabase.rpc("statistics_regions", filterArgs(selection)), signal),
  });
}

export interface VendorCount {
  vendor: string;
  keysets: number;
  regions: number;
}

/** Sets and listing regions for each vendor the filters match, the most sets first. */
export function vendorsOptions({ supabase, selection }: ListingStatisticsOptions) {
  return queryOptions({
    queryKey: [statisticsQueryRoot, "vendors", selection] as const,
    queryFn: async ({ signal }): Promise<Array<VendorCount>> =>
      await batchQuery(supabase.rpc("statistics_vendors", filterArgs(selection)), signal),
  });
}
