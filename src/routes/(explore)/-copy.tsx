import type { Tab } from "./-constants";

export const title = "KeycapLendar";
export const filters = {
  label: "Sort and filter",
  sort: {
    heading: "Sort",
    placeholder: "Sorting is coming soon.",
  },
  filter: {
    heading: "Filters",
    placeholder: "Filters are coming soon.",
  },
};

export const metadata: Record<Tab, { title: string; description: string }> = {
  calendar: {
    title: "Keycap Calendar",
    description: "Explore the keycap calendar for upcoming group buys and release dates.",
  },
  live: {
    title: "Live Keycap Group Buys",
    description: "Browse live keycap group buys and discover sets currently available to order.",
  },
  ic: {
    title: "Keycap Interest Checks",
    description: "Discover keycap interest checks and follow new designs before their group buys.",
  },
  previous: {
    title: "Previous Keycap Group Buys",
    description: "Browse previous keycap group buys and catch up on past releases.",
  },
  timeline: {
    title: "Keycap Timeline",
    description: "Explore keycap release timelines from interest checks through group buys.",
  },
  archive: {
    title: "Keycap Archive",
    description: "Explore the archive of keycap sets and their group buy history.",
  },
};

export const panel: Record<Tab, string> = {
  calendar: "Calendar is coming soon",
  live: "Live sets are coming soon",
  ic: "Interest checks are coming soon",
  previous: "Previous sets are coming soon",
  timeline: "Timeline is coming soon",
  archive: "Archive is coming soon",
};

const tab: Record<Tab, { label: string; icon: string; canFill: boolean }> = {
  calendar: { label: "Calendar", icon: "calendar_month", canFill: true },
  live: { label: "Live", icon: "store", canFill: true },
  ic: { label: "IC", icon: "forum", canFill: true },
  previous: { label: "Previous", icon: "history", canFill: false },
  timeline: { label: "Timeline", icon: "timeline", canFill: false },
  archive: { label: "Archive", icon: "all_inclusive", canFill: false },
};

export const tabs = {
  label: "Explore views",
  tab,
} as const;
