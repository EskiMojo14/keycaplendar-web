import { pluralise } from "#/utils";

import type { StatisticsGroupBy, Tab, TimelineCategory } from "./-constants";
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
    anchor: {
      gb: "Sets count in the month their group buy launched.",
      ic: "Sets count in the month their interest check started.",
    } satisfies Record<TimelineCategory, string>,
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
      range: (first: number, last: number) =>
        first === last ? integer.format(first) : `${integer.format(first)}–${integer.format(last)}`,
    },
    /** The tooltip's label for a month's count. */
    sets: "Sets",
    caption: (category: TimelineCategory) => `${timelineHeadings[category]}, by year`,
    year: "Year",
    yearTotal: "Total",
  },
  breakdown: {
    heading: (groupBy: StatisticsGroupBy) => `Sets per month by ${groupSingulars[groupBy]}`,
    /** Which groups are shown: the largest, or the ones the reader chose in the filters. */
    help: (groupBy: StatisticsGroupBy, named: number, chosen: boolean) =>
      chosen
        ? `The ${groupPlurals[groupBy]} you chose in the filters.`
        : `The ${named} ${groupPlurals[groupBy]} with the most sets, with the rest as Other. Choose ${groupPlurals[groupBy]} in the filters to compare them.`,
    /** Which groups the table lists. */
    tableHelp: (groupBy: StatisticsGroupBy, chosen: boolean) =>
      chosen
        ? `The ${groupPlurals[groupBy]} you chose in the filters, for one month.`
        : `Every ${groupSingulars[groupBy]} with sets in one month, the most first.`,
    /** Shown when more groups are chosen than the chart has colours for. */
    folded: (named: number) => `Past the first ${named}, they count as Other.`,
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
    sets: "Sets",
    share: "Share",
    month: "Month",
    total: "Total",
  },
};
