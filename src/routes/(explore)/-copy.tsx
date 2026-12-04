import type { Tab } from "./-constants";

export const title = "KeycapLendar";
export const sortLabel = "Sort";

export const metadata = {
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
} as const satisfies Record<Tab, { title: string; description: string }>;

export const panel = {
  calendar: "Calendar is coming soon",
  live: "Live sets are coming soon",
  ic: "Interest checks are coming soon",
  previous: "Previous sets are coming soon",
  timeline: "Timeline is coming soon",
  archive: "Archive is coming soon",
} as const satisfies Record<Tab, string>;

export const tabs = {
  label: "Explore views",
  tab: {
    calendar: { label: "Calendar", icon: "calendar_month", canFill: true },
    live: { label: "Live", icon: "store", canFill: true },
    ic: { label: "IC", icon: "forum", canFill: true },
    previous: { label: "Previous", icon: "history", canFill: false },
    timeline: { label: "Timeline", icon: "timeline", canFill: false },
    archive: { label: "Archive", icon: "all_inclusive", canFill: false },
  } as const satisfies Record<Tab, { label: string; icon: string; canFill: boolean }>,
} as const;
