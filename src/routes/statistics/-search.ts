import * as v from "valibot";

import {
  defaultStatisticsGroupBy,
  statisticsDateRange,
  statisticsGroupBySchema,
  statisticsYears,
  type StatisticsYearBounds,
} from "./-constants";
import type { StatisticsFilters, StatisticsSelection } from "./-queries";

const filterSelectionSchema = v.pipe(
  v.array(v.string()),
  v.transform((values) => [...new Set(values.filter((value) => value.trim().length > 0))]),
);
const yearSchema = v.pipe(v.number(), v.integer());

/** Search params every statistics view shares, so a view change keeps the filters. */
export const statisticsSearchSchema = v.looseObject({
  from: v.fallback(v.optional(yearSchema), undefined),
  to: v.fallback(v.optional(yearSchema), undefined),
  groupBy: v.fallback(
    v.optional(statisticsGroupBySchema, defaultStatisticsGroupBy),
    defaultStatisticsGroupBy,
  ),
  profiles: v.fallback(v.optional(filterSelectionSchema), undefined),
  cherry: v.fallback(v.optional(v.literal(true)), undefined),
  materials: v.fallback(v.optional(filterSelectionSchema), undefined),
  manufacturers: v.fallback(v.optional(filterSelectionSchema), undefined),
  regions: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeRegions: v.fallback(v.optional(v.literal(true)), undefined),
  vendors: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeVendors: v.fallback(v.optional(v.literal(true)), undefined),
  designers: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeDesigners: v.fallback(v.optional(v.literal(true)), undefined),
  shipped: v.fallback(v.optional(v.boolean()), undefined),
});
export type StatisticsSearch = v.InferOutput<typeof statisticsSearchSchema>;
export const statisticsSearchDefaults = v.getDefaults(statisticsSearchSchema);

export function filtersFromSearch(search: StatisticsSearch): StatisticsFilters {
  return {
    profiles: search.profiles,
    cherry: search.cherry,
    materials: search.materials,
    manufacturers: search.manufacturers,
    regions: search.regions,
    excludeRegions: search.excludeRegions,
    vendors: search.vendors,
    excludeVendors: search.excludeVendors,
    designers: search.designers,
    excludeDesigners: search.excludeDesigners,
    shipped: search.shipped,
  };
}

export function selectionFromSearch(
  search: StatisticsSearch,
  bounds: StatisticsYearBounds,
  today: string,
): StatisticsSelection {
  return {
    ...filtersFromSearch(search),
    ...statisticsDateRange(statisticsYears(search, bounds, today), bounds),
  };
}

/** Whether anything differs from the defaults, so the filters can show a badge and reset. */
export function isModified(search: StatisticsSearch) {
  return (
    search.from !== undefined ||
    search.to !== undefined ||
    search.groupBy !== defaultStatisticsGroupBy ||
    Object.values(filtersFromSearch(search)).some((value) => value !== undefined)
  );
}
