import type { Tab } from "./-constants";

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
