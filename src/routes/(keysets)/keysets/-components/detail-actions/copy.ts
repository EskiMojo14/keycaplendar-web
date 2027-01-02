import { pluralise } from "#/utils";

export const savedSets = {
  label: "Keyset actions",
  favourites: "Favourite",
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
export const moreActions = "More actions";
export const deleteKeyset = "Delete keyset";
export const deletion = {
  title: (name: string) => `Delete ${name}?`,
  description:
    "It will also disappear from people’s saved sets and collections. If the set was cancelled, change its status instead.",
  confirm: "Delete",
  deleted: (name: string) => `${name} deleted.`,
  alreadyDeleted: (name: string) => `${name} was already deleted.`,
  error: (name: string) => `Could not delete ${name}. Please try again.`,
  undo: "Undo",
  restored: (name: string) => `${name} restored.`,
  restoreExpired: (name: string) => `${name} can no longer be restored.`,
  restoreError: (name: string) => `Could not restore ${name}.`,
  retry: "Retry",
} as const;
export const collections = "Save to collection";
export const collectionsRefreshError = "Could not refresh your collections.";
export const inCollections = (count: number) => pluralise`In ${count} ${[count, "collection"]}`;
