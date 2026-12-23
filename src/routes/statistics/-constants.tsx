import * as v from "valibot";

export const tabs = ["summary", "timelines", "status", "shipping", "duration", "vendors"] as const;

export type Tab = (typeof tabs)[number];

export const panelId = "statistics-tab-content";

/** Tabs whose statistics are built; the rest show a placeholder without filters. */
export const builtTabs = new Set<Tab>(["status", "timelines", "duration", "shipping", "vendors"]);

/** The years statistics can cover, from the catalogue's earliest dated set to its latest. */
export interface StatisticsYearBounds {
  min: number;
  max: number;
}

/** The years statistics cover, both inclusive. Without a choice, they cover every year with sets. */
export function statisticsYears(
  { from, to }: { from?: number; to?: number },
  bounds: StatisticsYearBounds,
): [number, number] {
  const clamp = (year: number) => Math.min(bounds.max, Math.max(bounds.min, year));
  const first = clamp(from ?? bounds.min);
  return [first, Math.max(first, clamp(to ?? bounds.max))];
}

/**
 * The anchor dates the years cover, as ISO dates: the first included and the first excluded.
 * Each is `undefined` at the bounds, so sets outside them still count.
 */
export function statisticsDateRange([from, to]: [number, number], bounds: StatisticsYearBounds) {
  return {
    from: from > bounds.min ? `${from}-01-01` : undefined,
    to: to < bounds.max ? `${to + 1}-01-01` : undefined,
  };
}

export const statisticsGroupBySchema = v.picklist([
  "profile",
  "designer",
  "vendor",
  "manufacturer",
  "material",
]);
export type StatisticsGroupBy = v.InferOutput<typeof statisticsGroupBySchema>;
export const defaultStatisticsGroupBy: StatisticsGroupBy = "profile";

/** Which date a timeline counts sets by: their interest check or their group buy launch. */
export const timelineCategorySchema = v.picklist(["gb", "ic"]);
export type TimelineCategory = v.InferOutput<typeof timelineCategorySchema>;
export const defaultTimelineCategory: TimelineCategory = "gb";

/**
 * What a duration measures: a GB's length in days, or in calendar months the time from IC to GB
 * launch, from GB end to shipping, or from the original ETA to shipping or the current ETA.
 */
/** A per-set measure the duration components chart: a length of time, or how many vendors list a set. */
export type DurationMeasure = "gb" | "ic" | "ship" | "delay" | "vendors";

/** The Duration tab's measures. */
export const durationMeasureSchema = v.picklist(["gb", "ic"]);
export const defaultDurationMeasure = "gb" satisfies DurationMeasure;

/** The Shipping tab's measures. */
export const shippingMeasureSchema = v.picklist(["ship", "delay"]);
export const defaultShippingMeasure = "ship" satisfies DurationMeasure;
