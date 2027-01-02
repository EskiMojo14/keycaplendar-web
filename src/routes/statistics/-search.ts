import * as v from "valibot";

import {
  defaultDurationMeasure,
  defaultShippingMeasure,
  defaultStatisticsGroupBy,
  defaultTimelineCategory,
  durationMeasureSchema,
  shippingMeasureSchema,
  statisticsDateRange,
  statisticsGroupBySchema,
  statisticsYears,
  timelineCategorySchema,
  type StatisticsGroupBy,
  type StatisticsYearBounds,
  type Tab,
} from "./-constants";
import type { StatisticsFilters, StatisticsSelection } from "./-queries";

const filterSelectionSchema = v.pipe(
  v.array(v.string()),
  v.transform((values) => {
    const selection = [...new Set(values.filter((value) => value.trim().length > 0))];
    // Nothing chosen is no filter, rather than one that matches no sets.
    return selection.length ? selection : undefined;
  }),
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
  /** What Duration measures, a view setting rather than a filter. */
  duration: v.fallback(
    v.optional(durationMeasureSchema, defaultDurationMeasure),
    defaultDurationMeasure,
  ),
  /** What Shipping's durations measure, a view setting rather than a filter. */
  shipping: v.fallback(
    v.optional(shippingMeasureSchema, defaultShippingMeasure),
    defaultShippingMeasure,
  ),
  profiles: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeProfiles: v.fallback(v.optional(v.literal(true)), undefined),
  cherry: v.fallback(v.optional(v.boolean()), undefined),
  materials: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeMaterials: v.fallback(v.optional(v.literal(true)), undefined),
  manufacturers: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeManufacturers: v.fallback(v.optional(v.literal(true)), undefined),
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
    excludeProfiles: search.excludeProfiles,
    cherry: search.cherry,
    materials: search.materials,
    excludeMaterials: search.excludeMaterials,
    manufacturers: search.manufacturers,
    excludeManufacturers: search.excludeManufacturers,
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

/** Whether a view shows groups, and so offers Group by. */
export const showsGroups = (tab: Tab | undefined) => tab !== "summary";

/**
 * Whether anything the view offers differs from the defaults, so the filters can show a badge and
 * reset.
 */
export function isModified(search: StatisticsSearch, tab: Tab | undefined) {
  return (
    search.from !== undefined ||
    search.to !== undefined ||
    (showsGroups(tab) && search.groupBy !== defaultStatisticsGroupBy) ||
    Object.values(filtersFromSearch(search)).some((value) => value !== undefined)
  );
}

interface GroupFilterKeys {
  values: "profiles" | "designers" | "vendors" | "manufacturers" | "materials";
  exclude:
    | "excludeProfiles"
    | "excludeDesigners"
    | "excludeVendors"
    | "excludeManufacturers"
    | "excludeMaterials";
}

const groupFilterKeys: Record<StatisticsGroupBy, GroupFilterKeys> = {
  profile: { values: "profiles", exclude: "excludeProfiles" },
  designer: { values: "designers", exclude: "excludeDesigners" },
  vendor: { values: "vendors", exclude: "excludeVendors" },
  manufacturer: { values: "manufacturers", exclude: "excludeManufacturers" },
  material: { values: "materials", exclude: "excludeMaterials" },
};

/** The groups the filters include for a grouping. Excluding groups includes none by name. */
export function groupFilterValues(groupBy: StatisticsGroupBy, filters: StatisticsFilters) {
  const { values, exclude } = groupFilterKeys[groupBy];
  return filters[exclude] ? [] : (filters[values] ?? []);
}
