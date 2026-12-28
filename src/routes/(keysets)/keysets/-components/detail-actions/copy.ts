import { pluralise } from "#/utils";

export const savedSets = {
  label: "Keyset actions",
  favourites: "Favourite",
  bought: "Bought",
  hidden: "Hidden",
  loading: "Loading saved-set status…",
  loadError: "Could not load saved-set status.",
  retry: "Retry",
  saveError: "Could not update this keyset. Please try again.",
  seedColor: "Seed colour",
  seedColorUnavailableLabel: "Seed colour unavailable",
  seedColorUnavailable: "This keyset has no seed colour.",
} as const;

export const editKeyset = "Edit keyset";
export const collections = "Save to collection";
export const collectionsRefreshError = "Could not refresh your collections.";
export const inCollections = (count: number) => pluralise`In ${count} ${[count, "collection"]}`;
