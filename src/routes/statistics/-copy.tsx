import type { StatisticsGroupBy, StatisticsWindow, Tab } from "./-constants";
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
  status: { label: "Status", icon: "donut_large", canFill: false },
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
  window: {
    heading: "Time window",
    options: {
      "1y": "1 year",
      "2y": "2 years",
      "5y": "5 years",
      all: "All time",
    } satisfies Record<StatisticsWindow, string>,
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
  emptyHelp: "Try a longer time window or fewer filters.",
  totals: {
    heading: "Sets by status",
    anchor: "Sets count from their group buy launch, or their interest check until they launch.",
    caption: "Sets by status",
    status: "Status",
    sets: "Sets",
    share: "Share",
  },
  groups: {
    heading: (groupBy: StatisticsGroupBy) =>
      `Status by ${filters.groupBy.options[groupBy].toLowerCase()}`,
    caption: (groupBy: StatisticsGroupBy) => `Sets by status for each ${groupSingulars[groupBy]}`,
    help: (groupBy: StatisticsGroupBy) =>
      [`${groupPlurals[groupBy]} with the most sets come first.`, groupNotes[groupBy]]
        .filter(Boolean)
        .join(" "),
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
  profile: "Profiles",
  designer: "Designers",
  vendor: "Vendors",
  manufacturer: "Manufacturers",
  material: "Materials",
};

const groupNotes: Record<StatisticsGroupBy, string> = {
  profile: "",
  designer: "A set counts once for each of its designers.",
  vendor: "A set counts once for each of its vendors.",
  manufacturer: "Sets without a known manufacturer are left out.",
  material: "Sets without a known material are left out.",
};
