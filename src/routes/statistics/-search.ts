import * as v from "valibot";

import {
  defaultStatisticsGroupBy,
  defaultTimelineCategory,
  statisticsDateRange,
  statisticsGroupBySchema,
  statisticsYears,
  timelineCategorySchema,
  type StatisticsGroupBy,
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
  /** Timelines' choice of date, a view setting rather than a filter. */
  timeline: v.fallback(
    v.optional(timelineCategorySchema, defaultTimelineCategory),
    defaultTimelineCategory,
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
): StatisticsSelection {
  return {
    ...filtersFromSearch(search),
    ...statisticsDateRange(statisticsYears(search, bounds), bounds),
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

const groupFilters: Record<StatisticsGroupBy, (value: string) => Partial<StatisticsSearch>> = {
  profile: (value) => ({ profiles: [value], cherry: undefined }),
  designer: (value) => ({ designers: [value], excludeDesigners: undefined }),
  vendor: (value) => ({ vendors: [value], excludeVendors: undefined }),
  manufacturer: (value) => ({ manufacturers: [value] }),
  material: (value) => ({ materials: [value] }),
};

/** Search params that narrow the statistics to one group, replacing any choice for its kind. */
export function groupFilter(groupBy: StatisticsGroupBy, value: string) {
  return groupFilters[groupBy](value);
}
