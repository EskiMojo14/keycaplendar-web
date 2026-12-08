export const searchLabel = "Search keysets";
export const sortLabel = "Sort";
export const sort = {
  sortBy: "Sort by",
  order: "Sort order",
  bestMatch: "Best match",
  name: "Name",
  groupBuy: "Group-buy launch",
  interestCheck: "IC date",
  ascending: "A-Z",
  descending: "Z-A",
  oldest: "Oldest",
  newest: "Newest",
} as const;
export const historyError = "Search history could not be saved or loaded on this device.";
export const recentSearches = "Recent searches";
export const favourites = {
  label: (name: string) => `Favourite ${name}`,
  loadError: "Favourites could not be loaded.",
  saveError: "Could not update this favourite. Please try again.",
  retry: "Retry favourites",
} as const;
export const results = {
  title: "Search results",
  loading: "Loading keysets…",
  errorTitle: "Search results could not be loaded",
  errorDescription: "Check your connection and try again.",
  refreshError: "Search results could not be updated. Showing the last loaded results.",
  retry: "Retry search",
  summary(count: number) {
    const formattedCount = count.toLocaleString("en-GB");
    return `Top ${formattedCount} ${count === 1 ? "match" : "matches"}`;
  },
  sorted(summary: string, field: string, order: string) {
    return `${summary} · Sorted by ${field}, ${order}`;
  },
} as const;

export const metadata = {
  title: "Search Keycap Sets",
  description: "Search the Keycaplendar catalogue of keycap sets.",
} as const;

export const emptyState = {
  title: "Find your next favourite keyset",
  supporting: "Enter a keyset name in the search bar above.",
} as const;

export const noResults = {
  title: "No keysets found",
  supporting: "Try a different search.",
} as const;
