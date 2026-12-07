export const searchLabel = "Search keysets";
export const sortLabel = "Sort";
export const historyError = "Search history could not be saved or loaded on this device.";
export const recentSearches = "Recent searches";
export const suggestions = {
  label: "Keyset suggestions",
  loading: "Loading keyset suggestions…",
  error: "Keyset suggestions could not be loaded.",
  retry: "Try again",
} as const;

export const results = {
  title: "Search results",
  loading: "Loading keysets…",
  updating: "Updating keysets…",
  errorTitle: "Search results could not be loaded",
  errorDescription: "Check your connection and try again.",
  refreshError: "Search results could not be updated. Showing the last loaded results.",
  retry: "Retry search",
  summary(count: number) {
    const formattedCount = count.toLocaleString("en-GB");
    return `Top ${formattedCount} ${count === 1 ? "match" : "matches"}`;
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
