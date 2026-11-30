import type { Tab } from "./-constants";

export const title = "Statistics";

export const metadata = {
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
} as const satisfies Record<Tab, { title: string; description: string }>;

export const panel = {
  summary: "summary",
  timelines: "timelines",
  status: "status",
  shipped: "shipped",
  duration: "duration",
  vendors: "vendors",
} as const satisfies Record<Tab, string>;

export const tabs = {
  label: "Statistics views",
  tab: {
    summary: { label: "Summary", icon: "dashboard" },
    timelines: { label: "Timelines", icon: "timeline" },
    status: { label: "Status", icon: "donut_large" },
    shipped: { label: "Shipped", icon: "local_shipping" },
    duration: { label: "Duration", icon: "date_range" },
    vendors: { label: "Vendors", icon: "store" },
  } as const satisfies Record<Tab, { label: string; icon: string }>,
} as const;
