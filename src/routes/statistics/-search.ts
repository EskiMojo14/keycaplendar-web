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

interface GroupFilterKeys {
  values: "profiles" | "designers" | "vendors" | "manufacturers" | "materials";
  exclude?: "excludeDesigners" | "excludeVendors";
}

const groupFilterKeys: Record<StatisticsGroupBy, GroupFilterKeys> = {
  profile: { values: "profiles" },
  designer: { values: "designers", exclude: "excludeDesigners" },
  vendor: { values: "vendors", exclude: "excludeVendors" },
  manufacturer: { values: "manufacturers" },
  material: { values: "materials" },
};

/** The groups the filters include for a grouping. Excluding groups includes none by name. */
export function groupFilterValues(groupBy: StatisticsGroupBy, filters: StatisticsFilters) {
  const { values, exclude } = groupFilterKeys[groupBy];
  return exclude && filters[exclude] ? [] : (filters[values] ?? []);
}

/** Search params that include only these groups, or every group when there are none. */
export function groupFilterSearch(
  groupBy: StatisticsGroupBy,
  values: ReadonlyArray<string>,
): Partial<StatisticsSearch> {
  const { values: key, exclude } = groupFilterKeys[groupBy];
  return {
    [key]: values.length > 0 ? [...values] : undefined,
    ...(exclude && { [exclude]: undefined }),
  };
}

/** The filters without the grouping's own, so a breakdown can list every group to choose from. */
export function withoutGroupFilter(
  groupBy: StatisticsGroupBy,
  filters: StatisticsFilters,
): StatisticsFilters {
  const { values, exclude } = groupFilterKeys[groupBy];
  const { [values]: _values, ...rest } = filters;
  if (exclude) delete rest[exclude];
  return rest;
}
