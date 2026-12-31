import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

export const searchLabel = "Search keysets";
export { sort, sortLabel } from "#/routes/(keysets)/-components/keyset-sort-copy";
export const historyError = "Search history could not be saved or loaded on this device.";
export const recentSearches = "Recent searches";
export const results = {
  title: "Search results",
  loading: "Loading keysets…",
  errorTitle: "Search results could not be loaded",
  errorDescription: "Check your connection and try again.",
  refreshError: "Search results could not be updated. Showing the last loaded results.",
  retry: "Retry search",
  summary(count: number) {
    const formattedCount = integer.format(count);
    return pluralise`Top ${formattedCount} ${[count, "match", "matches"]}`;
  },
  sorted(summary: string, field: string, order: string) {
    return `${summary} · Sorted by ${field}, ${order}`;
  },
} as const;

export const metadata = {
  title: "Search Keycap Sets",
  description: "Search the KeycapLendar catalogue of keycap sets.",
} as const;

export const emptyState = {
  title: "Looking for a particular keyset?",
  supporting: "Enter a keyset name in the search bar above.",
} as const;

export const recent = {
  titles: { created_at: "Recently added", updated_at: "Recently updated" },
  showAll: "Show all",
  showAllLabels: {
    created_at: "Show all recently added keysets",
    updated_at: "Show all recently updated keysets",
  },
  loading: "Loading recent keysets…",
  error: "Recent keysets could not be loaded.",
  refreshError: "Recent keysets could not be updated. Showing the last loaded keysets.",
  retry: "Retry",
} as const;

export const noResults = {
  title: "No keysets found",
  supporting: "Try a different search.",
} as const;
