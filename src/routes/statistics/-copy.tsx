import { pluralise } from "#/utils";

import type { DurationMeasure, StatisticsGroupBy, Tab, TimelineCategory } from "./-constants";
import type { KeysetStatus } from "./-queries";

export const title = "Statistics";

export const metadata: Record<Tab, { title: string; description: string }> = {
  summary: {
    title: "Keycap Statistics",
    description: "Explore a summary of keycap group buy and release statistics.",
  },
  timelines: {
    title: "Keycap Timeline Statistics",
    description: "Explore keycap group buy and release trends over time.",
  },
  status: {
    title: "Keycap Status Statistics",
    description:
      "Explore how keycap sets are distributed across group buy and production statuses.",
  },
  shipped: {
    title: "Shipped Keycap Statistics",
    description: "Explore shipping statistics for completed keycap group buys.",
  },
  duration: {
    title: "Keycap Duration Statistics",
    description: "Explore keycap group buy and production durations.",
  },
  vendors: {
    title: "Keycap Vendor Statistics",
    description: "Explore keycap group buy statistics by vendor.",
  },
};

export const panel: Record<Tab, string> = {
  summary: "Statistics summary is coming soon",
  timelines: "Timeline statistics are coming soon",
  status: "Status statistics are coming soon",
  shipped: "Shipping statistics are coming soon",
  duration: "Duration statistics are coming soon",
  vendors: "Vendor statistics are coming soon",
};

const tab: Record<Tab, { label: string; icon: string; canFill: boolean }> = {
  summary: { label: "Summary", icon: "dashboard", canFill: true },
  timelines: { label: "Timelines", icon: "timeline", canFill: false },
  status: { label: "Status", icon: "traffic", canFill: true },
  shipped: { label: "Shipped", icon: "local_shipping", canFill: true },
  duration: { label: "Duration", icon: "date_range", canFill: true },
  vendors: { label: "Vendors", icon: "store", canFill: true },
};

export const tabs = {
  label: "Statistics views",
  tab,
} as const;

export const filters = {
  label: "Filters",
  action: "Filter statistics",
  modified: "Filters changed",
  reset: "Reset",
  years: {
    heading: "Years",
    first: "First year",
    last: "Last year",
    range: (first: number, last: number) => (first === last ? `${first}` : `${first}–${last}`),
  },
  groupBy: {
    heading: "Group by",
    options: {
      profile: "Profile",
      designer: "Designer",
      vendor: "Vendor",
      manufacturer: "Manufacturer",
      material: "Material",
    } satisfies Record<StatisticsGroupBy, string>,
  },
  filter: { heading: "Filters" },
};

const partList = new Intl.ListFormat("en-US", { style: "long", type: "conjunction" });

export const statusLabels = {
  ic: "Interest check",
  future: "Future",
  ongoing: "Live",
  closed: "Closed",
  canceled: "Cancelled",
} satisfies Record<KeysetStatus, string>;

export const status = {
  loading: "Loading status statistics",
  error: "Could not load status statistics",
  refreshError: "Could not refresh status statistics.",
  retry: "Retry",
  empty: "No sets match these filters",
  emptyHelp: "Try more years or fewer filters.",
  totals: {
    heading: "Sets by status",
    /** The status bar's accessible name: each status with its sets and share, in bar order. */
    bar: (parts: Array<{ status: KeysetStatus; sets: string; share: string }>) =>
      `Sets by status: ${partList.format(
        parts.map((part) => `${statusLabels[part.status]} ${part.sets} (${part.share})`),
      )}`,
  },
  groups: {
    heading: (groupBy: StatisticsGroupBy) =>
      `Status by ${filters.groupBy.options[groupBy].toLowerCase()}`,
    caption: (groupBy: StatisticsGroupBy) => `Sets by status for each ${groupSingulars[groupBy]}`,
    /** How sets count towards groups, where that isn't obvious. */
    note: (groupBy: StatisticsGroupBy) => groupNotes[groupBy],
    /** The header above the status columns. */
    statuses: "Status",
    total: "Total",
  },
};

const groupSingulars: Record<StatisticsGroupBy, string> = {
  profile: "profile",
  designer: "designer",
  vendor: "vendor",
  manufacturer: "manufacturer",
  material: "material",
};

const groupPlurals: Record<StatisticsGroupBy, string> = {
  profile: "profiles",
  designer: "designers",
  vendor: "vendors",
  manufacturer: "manufacturers",
  material: "materials",
};

const groupNotes: Record<StatisticsGroupBy, string> = {
  profile: "",
  designer: "A set counts once for each of its designers.",
  vendor: "A set counts once for each of its vendors.",
  manufacturer: "Sets without a known manufacturer are left out.",
  material: "Sets without a known material are left out.",
};

const integer = new Intl.NumberFormat("en-GB");

const timelineHeadings: Record<TimelineCategory, string> = {
  gb: "Group buys per month",
  ic: "Interest checks per month",
};

export const timelines = {
  loading: "Loading timeline statistics",
  error: "Could not load timeline statistics",
  refreshError: "Could not refresh timeline statistics.",
  retry: "Retry",
  empty: "No sets match these filters",
  emptyHelp: "Try more years or fewer filters.",
  categories: {
    label: "Count sets by",
    options: {
      gb: { label: "Group buys", icon: "shopping_cart" },
      ic: { label: "Interest checks", icon: "forum" },
    } satisfies Record<TimelineCategory, { label: string; icon: string }>,
  },
  months: {
    heading: (category: TimelineCategory) => timelineHeadings[category],
    total: (keysets: number) => pluralise`${integer.format(keysets)} ${[keysets, "set"]}`,
    undated: (keysets: number) =>
      pluralise`${integer.format(keysets)} ${[keysets, "launch is", "launches are"]} only known to the quarter or year, so ${[keysets, "it isn't", "they aren't"]} shown.`,
    views: {
      label: "View",
      options: {
        chart: { label: "Chart", icon: "calendar_view_month" },
        table: { label: "Table", icon: "table" },
      },
    },
    chartLabel: (category: TimelineCategory, years: string) =>
      `${timelineHeadings[category]}, ${years}`,
    chartDescription:
      "Each row is a year and each column a month. Stronger colours mean more sets.",
    legend: {
      label: "Sets per month",
      none: "None",
    },
    /** The tooltip's label for a month's count. */
    sets: "Sets",
    caption: (category: TimelineCategory) => `${timelineHeadings[category]}, by year`,
    year: "Year",
    yearTotal: "Total",
  },
  breakdown: {
    heading: (groupBy: StatisticsGroupBy) => `Sets per month by ${groupSingulars[groupBy]}`,
    /** Shown when more groups are chosen than the chart has colours for. */
    folded: (groupBy: StatisticsGroupBy, named: number) =>
      `The chart names the ${named} chosen ${groupPlurals[groupBy]} with the most sets; the rest count as Other.`,
    note: (groupBy: StatisticsGroupBy) => groupNotes[groupBy],
    views: {
      label: "View",
      options: {
        bars: { label: "Bars", icon: "bar_chart" },
        lines: { label: "Lines", icon: "show_chart" },
        table: { label: "Table", icon: "table" },
      },
    },
    other: "Other",
    chartLabel: (category: TimelineCategory, groupBy: StatisticsGroupBy, years: string) =>
      `${timelineHeadings[category]} by ${groupSingulars[groupBy]}, ${years}`,
    chartDescription: (view: "bars" | "lines") =>
      view === "bars"
        ? "Each bar is a month, split into a block for each group."
        : "Each line is a group, with a point for each month.",
    legend: "Key",
    caption: (category: TimelineCategory, groupBy: StatisticsGroupBy, month: string) =>
      `${timelineHeadings[category]} for each ${groupSingulars[groupBy]}, ${month}`,
    monthTotal: (month: string, keysets: number) =>
      pluralise`${integer.format(keysets)} ${[keysets, "set"]} in ${month}.`,
    emptyMonth: (month: string) => `No sets in ${month}`,
    /** The month has sets, but none belong to a group. */
    emptyMonthGroups: (groupBy: StatisticsGroupBy, month: string) =>
      `No sets with a known ${groupSingulars[groupBy]} in ${month}`,
    /** No set has a month to chart. */
    emptyDates: "No sets with a known month",
    /** Sets have months, but none belong to a group. */
    emptyGroups: (groupBy: StatisticsGroupBy) => `No sets with a known ${groupSingulars[groupBy]}`,
    sets: "Sets",
    share: "Share",
    month: "Month",
    total: "Total",
  },
};

const durationHeadings: Record<DurationMeasure, string> = {
  gb: "GB length",
  ic: "Time from IC to GB",
};

const decimal = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });

/** A duration with its unit: days for GB length, months for IC to GB. */
function durationValue(measure: DurationMeasure, value: number) {
  const unit = measure === "gb" ? "day" : "month";
  return pluralise`${decimal.format(value)} ${[value, unit]}`;
}

export const duration = {
  loading: "Loading duration statistics",
  error: "Could not load duration statistics",
  refreshError: "Could not refresh duration statistics.",
  retry: "Retry",
  empty: "No sets match these filters",
  emptyHelp: "Try more years or fewer filters.",
  measures: {
    label: "Measure",
    options: {
      gb: { label: "GB length", icon: "timer" },
      ic: { label: "IC to GB", icon: "hourglass_top" },
    } satisfies Record<DurationMeasure, { label: string; icon: string }>,
  },
  value: durationValue,
  /** A unit on its own, for an axis or column. */
  unit: (measure: DurationMeasure) => (measure === "gb" ? "Days" : "Months"),
  summary: {
    heading: (measure: DurationMeasure) => durationHeadings[measure],
    total: (keysets: number) => pluralise`${integer.format(keysets)} ${[keysets, "set"]}`,
    unmeasured: (measure: DurationMeasure, keysets: number) =>
      measure === "gb"
        ? pluralise`${integer.format(keysets)} ${[keysets, "set isn't", "sets aren't"]} shown, because ${[keysets, "its", "their"]} launch day or end date isn't known, or ${[keysets, "it was", "they were"]} cancelled.`
        : pluralise`${integer.format(keysets)} ${[keysets, "launch is", "launches are"]} only known to the quarter or year, so ${[keysets, "it isn't", "they aren't"]} shown.`,
    figures: "Averages",
    mean: "Mean",
    median: "Median",
    mode: "Mode",
    range: "Range",
    deviation: "Standard deviation",
    rangeValue: (measure: DurationMeasure, min: number, max: number) =>
      min === max
        ? durationValue(measure, min)
        : `${decimal.format(min)}–${durationValue(measure, max)}`,
    chartLabel: (measure: DurationMeasure, years: string) =>
      `${durationHeadings[measure]}, ${years}`,
    chartDescription: "Each bar is a length, as tall as the number of sets that took it.",
    /** The final bar, which gathers the longest durations. */
    overflow: (value: number) => `${integer.format(value)}+`,
    sets: "Sets",
  },
  breakdown: {
    heading: (measure: DurationMeasure, groupBy: StatisticsGroupBy) =>
      `${durationHeadings[measure]} by ${groupSingulars[groupBy]}`,
    /** Shown when the chart leaves groups to the table. */
    limited: (groupBy: StatisticsGroupBy, shown: number) =>
      `The chart shows the ${shown} ${groupPlurals[groupBy]} with the most sets; the table lists them all.`,
    note: (groupBy: StatisticsGroupBy) => groupNotes[groupBy],
    /** Sets have durations, but none belong to a group. */
    emptyGroups: (groupBy: StatisticsGroupBy) => `No sets with a known ${groupSingulars[groupBy]}`,
    /** Shown when sets past the axis's end are drawn at its edge. */
    clamped: (measure: DurationMeasure, edge: number) =>
      `Sets taking ${durationValue(measure, edge)} or more sit at the right edge.`,
    views: {
      label: "View",
      options: {
        chart: { label: "Chart", icon: "candlestick_chart" },
        table: { label: "Table", icon: "table" },
      },
    },
    chartLabel: (measure: DurationMeasure, groupBy: StatisticsGroupBy, years: string) =>
      `${durationHeadings[measure]} by ${groupSingulars[groupBy]}, ${years}`,
    chartDescription:
      "Each row is a group. Its box spans the middle half of its sets, with a line at the median. Whiskers reach the furthest sets within one and a half box lengths, and dots mark sets beyond them.",
    caption: (measure: DurationMeasure, groupBy: StatisticsGroupBy) =>
      `${durationHeadings[measure]} for each ${groupSingulars[groupBy]}`,
    sets: "Sets",
    quartiles: "Middle half",
    outlier: "Outlier",
  },
};
