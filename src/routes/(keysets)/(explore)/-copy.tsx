import type { Tab } from "./-constants";

export const filters = {
  label: "Sort and filter",
  sort: {
    heading: "Sort",
    modified: "Sort settings changed",
    reset: "Reset",
  },
  filter: {
    heading: "Filters",
    saved: "My sets",
    favorites: "Favourites",
    bought: "Bought",
    shipping: "Shipping",
    shipped: "Shipped",
    unshipped: "Unshipped",
    profiles: "Profiles",
    anyCherry: "Any Cherry",
    materials: "Materials",
    regions: "Regions",
    vendors: "Vendors",
    designers: "Designers",
    colours: "Colours",
    colourMatch: "Match colours",
    someColours: "Some",
    everyColour: "Every",
    someColoursLabel: "Match at least one selected colour",
    everyColourLabel: "Match every selected colour",
    clearColours: "Clear colours",
    include: "Include",
    exclude: "Exclude",
    includeMode: (label: string) => `Include ${label}`,
    excludeMode: (label: string) => `Exclude ${label}`,
    selectionMode: (label: string) => `${label} selection mode`,
    loading: (label: string) => `Loading ${label.toLowerCase()}`,
    error: (label: string) => `Could not load ${label.toLowerCase()}.`,
    refreshError: (label: string) => `Could not refresh ${label.toLowerCase()}.`,
    retry: "Retry",
    modified: "Filters changed",
    sortAndFilterModified: "Sort settings and filters changed",
    noMatches: "No matching sets",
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
  calendar: "No current or upcoming sets",
  live: "No live sets",
  ic: "No interest checks",
  previous: "No previous sets",
  timeline: "No sets with group-buy dates",
  archive: "No sets in the archive",
};

export const results = {
  loading: "Loading sets",
  updatingSort: "Updating sort order",
  error: "Could not load sets",
  refreshError: "Could not refresh sets.",
  retry: "Retry",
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
