import type { Tab } from "./-constants";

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
