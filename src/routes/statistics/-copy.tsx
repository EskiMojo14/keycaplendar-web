import { conjunction } from "#/shared/lib/intl/lists";
import { decimal, integer, percent } from "#/shared/lib/intl/numbers";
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
  shipping: {
    title: "Keycap Shipping Statistics",
    description:
      "Explore how many keycap sets have shipped, how long they took, and how late they ran.",
  },
  duration: {
    title: "Keycap Duration Statistics",
    description: "Explore keycap group buy and production durations.",
  },
  vendors: {
    title: "Keycap Vendor Statistics",
    description: "Explore how many vendors list each keycap set, and the regions they sell to.",
  },
};

const tab: Record<Tab, { label: string; icon: string; canFill: boolean }> = {
  summary: { label: "Summary", icon: "dashboard", canFill: true },
  timelines: { label: "Timelines", icon: "timeline", canFill: false },
  status: { label: "Status", icon: "traffic", canFill: true },
  shipping: { label: "Shipping", icon: "local_shipping", canFill: true },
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
      `Sets by status: ${conjunction.format(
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
  ship: "Time to ship",
  delay: "Delay",
  vendors: "Vendors per set",
};

/** What each measure's statistics are called in loading and error messages. */
const durationSubjects: Record<DurationMeasure, string> = {
  gb: "duration statistics",
  ic: "duration statistics",
  ship: "shipping times",
  delay: "delays",
  vendors: "vendor counts",
};

const units: Record<DurationMeasure, { singular: string; plural: string }> = {
  gb: { singular: "day", plural: "Days" },
  ic: { singular: "month", plural: "Months" },
  ship: { singular: "month", plural: "Months" },
  delay: { singular: "month", plural: "Months" },
  vendors: { singular: "vendor", plural: "Vendors" },
};

/** A value with its unit, such as "28 days" or "5 vendors". */
function durationValue(measure: DurationMeasure, value: number) {
  return pluralise`${decimal.format(value)} ${[value, units[measure].singular]}`;
}

const unmeasurableTitles: Record<DurationMeasure, string> = {
  gb: "No GB lengths to show",
  ic: "No times from IC to GB to show",
  ship: "No shipping times to show",
  delay: "No delays to show",
  vendors: "No vendor counts to show",
};

const unmeasured: Record<DurationMeasure, (keysets: number) => string> = {
  gb: (keysets) =>
    pluralise`${integer.format(keysets)} ${[keysets, "set isn't", "sets aren't"]} shown, because ${[keysets, "its", "their"]} launch day or end date isn't known, or ${[keysets, "it was", "they were"]} cancelled.`,
  ic: (keysets) =>
    pluralise`${integer.format(keysets)} ${[keysets, "set isn't", "sets aren't"]} shown, because ${[keysets, "its", "their"]} launch is only known to the quarter or year, or is before ${[keysets, "its", "their"]} IC.`,
  ship: (keysets) =>
    pluralise`${integer.format(keysets)} ${[keysets, "set isn't", "sets aren't"]} shown, because ${[keysets, "it hasn't", "they haven't"]} shipped, ${[keysets, "it was", "they were"]} cancelled, ${[keysets, "its", "their"]} GB end or ship month isn't known, or ${[keysets, "its", "their"]} ship date is before ${[keysets, "its", "their"]} GB end.`,
  // Every set has a vendor count, so none are left out.
  vendors: () => "",
  delay: (keysets) =>
    pluralise`${integer.format(keysets)} ${[keysets, "set isn't", "sets aren't"]} shown, because ${[keysets, "its", "their"]} original ETA, or ${[keysets, "its", "their"]} ship date or current ETA, isn't known to the month, or ${[keysets, "it was", "they were"]} cancelled.`,
};

/** What sits at a box plot's right edge, before the edge's value. */
const clampedSubjects: Record<DurationMeasure, string> = {
  gb: "Sets taking",
  ic: "Sets taking",
  ship: "Sets taking",
  delay: "Delays of",
  vendors: "Sets with",
};

export const duration = {
  loading: (measure: DurationMeasure) => `Loading ${durationSubjects[measure]}`,
  error: (measure: DurationMeasure) => `Could not load ${durationSubjects[measure]}`,
  refreshError: (measure: DurationMeasure) => `Could not refresh ${durationSubjects[measure]}.`,
  retry: "Retry",
  empty: "No sets match these filters",
  emptyHelp: "Try more years or fewer filters.",
  /** Shown when sets match, but none can be measured. */
  unmeasurable: (measure: DurationMeasure) => unmeasurableTitles[measure],
  measures: {
    label: "Measure",
    options: {
      gb: { label: "GB length", icon: "timer" },
      ic: { label: "IC to GB", icon: "hourglass_top" },
    } satisfies Record<"gb" | "ic", { label: string; icon: string }>,
  },
  value: durationValue,
  /** A unit on its own, for an axis or column. */
  unit: (measure: DurationMeasure) => units[measure].plural,
  summary: {
    heading: (measure: DurationMeasure) => durationHeadings[measure],
    total: (keysets: number) => pluralise`${integer.format(keysets)} ${[keysets, "set"]}`,
    unmeasured: (measure: DurationMeasure, keysets: number) => unmeasured[measure](keysets),
    /** What a negative value means, for measures that can have one. */
    note: (measure: DurationMeasure) =>
      measure === "delay"
        ? "Below zero, a set shipped, or is now expected, earlier than first planned."
        : undefined,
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
    chartDescription: (measure: DurationMeasure, median?: number) => {
      const bars =
        measure === "vendors"
          ? "Each bar is a number of vendors, as tall as the number of sets that many vendors list."
          : "Each bar is a length, as tall as the number of sets that took it.";
      return median === undefined
        ? bars
        : `${bars} A line marks the median, ${durationValue(measure, median)}.`;
    },
    /** Labels the median's line on a chart. */
    medianLabel: (measure: DurationMeasure, median: number) =>
      `Median: ${durationValue(measure, median)}`,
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
      `${clampedSubjects[measure]} ${durationValue(measure, edge)} or more sit at the right edge.`,
    views: {
      label: "View",
      options: {
        chart: { label: "Chart", icon: "candlestick_chart" },
        table: { label: "Table", icon: "table" },
      },
    },
    chartLabel: (measure: DurationMeasure, groupBy: StatisticsGroupBy, years: string) =>
      `${durationHeadings[measure]} by ${groupSingulars[groupBy]}, ${years}`,
    chartDescription: (measure: DurationMeasure, median: number) =>
      `Each row is a group. Its box spans the middle half of its sets, with a line at the median. Whiskers reach the furthest sets within one and a half box lengths, and dots mark sets beyond them. A dashed line marks the overall median, ${durationValue(measure, median)}.`,
    /** Labels the line at the median of every set, across all groups. */
    overallMedian: (measure: DurationMeasure, median: number) =>
      `Overall median: ${durationValue(measure, median)}`,
    caption: (measure: DurationMeasure, groupBy: StatisticsGroupBy) =>
      `${durationHeadings[measure]} for each ${groupSingulars[groupBy]}`,
    sets: "Sets",
    quartiles: "Middle half",
    outlier: "Outlier",
  },
};

export const shipping = {
  loading: "Loading shipping statistics",
  error: "Could not load shipping statistics",
  refreshError: "Could not refresh shipping statistics.",
  retry: "Retry",
  empty: "No sets match these filters",
  emptyHelp: "Try more years or fewer filters.",
  /** Shown when sets match, but all of them were cancelled. */
  allCancelled: "No shipping statistics to show",
  allCancelledHelp: (keysets: number) =>
    pluralise`${integer.format(keysets)} ${[keysets, "set isn't", "sets aren't"]} counted, because ${[keysets, "it was", "they were"]} cancelled.`,
  /** The filter sheet's choice of what the durations below measure. */
  measures: {
    ship: { label: "Time to ship", icon: "local_shipping" },
    delay: { label: "Delay", icon: "running_with_errors" },
  } satisfies Record<"ship" | "delay", { label: string; icon: string }>,
  shipped: "Shipped",
  unshipped: "Not shipped",
  months: {
    heading: "Shipped by GB end",
    summary: (keysets: number, shipped: number) =>
      pluralise`${integer.format(keysets)} ${[keysets, "set"]}, ${percent.format(keysets ? shipped / keysets : 0)} shipped`,
    cancelled: "Cancelled sets aren't counted.",
    /** Sets match, but none has a GB end to chart. */
    empty: "No sets with a known GB end",
    noEnd: (keysets: number) =>
      pluralise`${integer.format(keysets)} ${[keysets, "set isn't", "sets aren't"]} shown, because ${[keysets, "its", "their"]} GB end isn't known.`,
    views: {
      label: "View",
      options: {
        chart: { label: "Chart", icon: "calendar_view_month" },
        table: { label: "Table", icon: "table" },
      },
    },
    shareShipped: "Share shipped",
    legend: {
      label: "Shipped",
      none: "No sets",
    },
    chartLabel: (years: string) => `Share of sets shipped by GB end month, ${years}`,
    chartDescription:
      "Each cell is a month, coloured by the share of sets ending their GB that month that have shipped.",
    caption: "Sets shipped by GB end month",
    month: "GB end",
    total: "Total",
    share: "Shipped",
  },
  groups: {
    heading: (groupBy: StatisticsGroupBy) => `Shipped by ${groupSingulars[groupBy]}`,
    caption: (groupBy: StatisticsGroupBy) => `Sets shipped for each ${groupSingulars[groupBy]}`,
    note: (groupBy: StatisticsGroupBy) => groupNotes[groupBy],
    sets: "Sets",
    share: "Shipped share",
  },
  share: (value: number) => percent.format(value),
};

export const vendors = {
  loading: "Loading vendor statistics",
  error: "Could not load vendor statistics",
  refreshError: "Could not refresh vendor statistics.",
  retry: "Retry",
  empty: "No sets match these filters",
  emptyHelp: "Try more years or fewer filters.",
  views: {
    label: "View",
    options: {
      chart: { label: "Chart", icon: "bar_chart" },
      table: { label: "Table", icon: "table" },
    },
  },
  sets: "Sets",
  regions: {
    heading: "Listing regions",
    note: "A set counts once for each region it's listed in.",
    /** Shown when the chart leaves regions to the table. */
    limited: (shown: number) =>
      `The chart shows the ${shown} regions with the most sets; the table lists them all.`,
    empty: "No listings with a region",
    chartLabel: (years: string) => `Sets per listing region, ${years}`,
    chartDescription: "Each bar is a region, as long as the number of sets listed there.",
    caption: "Sets and vendors per listing region",
    region: "Region",
    vendors: "Vendors",
  },
  top: {
    heading: "Vendors",
    caption: "Sets and listing regions for each vendor",
    vendor: "Vendor",
    regions: "Regions",
  },
};

export const summary = {
  loading: "Loading summary statistics",
  error: "Could not load summary statistics",
  refreshError: "Could not refresh summary statistics.",
  retry: "Retry",
  empty: "No sets match these filters",
  emptyHelp: "Try more years or fewer filters.",
  /** Names the status card's legend. */
  statusLegend: "Key",
  figures: {
    heading: "Overview",
    sets: "Sets",
    live: "Live group buys",
    shipped: "Shipped",
    gbLength: "Median GB length",
    delay: "Median delay",
    /** The sets a share or median is taken from, where that isn't every set. */
    shippedFrom: (keysets: number) =>
      pluralise`Of ${integer.format(keysets)} ${[keysets, "set"]} with a GB end`,
    measuredFrom: (keysets: number) =>
      pluralise`From ${integer.format(keysets)} ${[keysets, "set"]}`,
  },
  months: {
    empty: "No group buys with a known launch month",
    chartLabel: (years: string) => `Group buys per month, ${years}`,
    chartDescription:
      "Each bar is a month, as tall as the number of group buys that launched in it.",
  },
  /** Each card's link to the tab with the full statistics. */
  more: (view: Tab) => `See ${tabs.tab[view].label}`,
};
