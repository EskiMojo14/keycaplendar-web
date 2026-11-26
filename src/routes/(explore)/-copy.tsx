import type { Tab } from "./-constants";

export const tabs = {
  label: "Explore views",
  tab: {
    calendar: { label: "Calendar", icon: "calendar_month" },
    live: { label: "Live", icon: "store" },
    ic: { label: "IC", icon: "forum" },
    previous: { label: "Previous", icon: "history" },
    timeline: { label: "Timeline", icon: "timeline" },
    archive: { label: "Archive", icon: "all_inclusive" },
  } as const satisfies Record<Tab, { label: string; icon: string }>,
} as const;
