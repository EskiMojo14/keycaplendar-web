export const searchLabel = "Search keysets";
export const sortLabel = "Sort";
export const historyError = "Search history could not be saved or loaded on this device.";
export const loadingSuggestions = "Loading keyset suggestions…";
export const suggestionsError = "Keyset suggestions could not be loaded.";
export const retrySuggestions = "Try again";
export const recentSearches = "Recent searches";
export const keysetSuggestions = "Keyset suggestions";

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
