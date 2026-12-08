export const description = "Explore this keyset on Keycaplendar.";
export const back = "Go back";
export const savedSets = {
  label: "Save this keyset",
  favourites: "Favourite",
  bought: "Bought",
  hidden: "Hidden",
  loading: "Loading saved-set status…",
  loadError: "Could not load saved-set status.",
  retry: "Retry",
  saveError: "Could not update this keyset. Please try again.",
} as const;

export function thumbnailAlt(name: string) {
  return `${name} keycaps`;
}

export function unavailableThumbnail(name: string) {
  return `${name}: image unavailable`;
}
