import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

export const create = {
  title: "Add keyset",
  description: "Create a keyset in the KeycapLendar catalogue.",
} as const;

export const edit = {
  title: "Edit keyset",
  description: "Edit a keyset in the KeycapLendar catalogue.",
} as const;

export const saveError = "Could not save the keyset. Try saving again.";
export const missingRegionSaveError =
  "A listing uses a region that no longer exists. Edit the listing to remove it, then save again.";
export const imageSaveError =
  "Could not save the images. Use PNG, JPEG, WebP, GIF, or AVIF files, or publicly accessible image links up to 8 MB each.";
export const imageTimeoutError =
  "The images took too long to process. Save with fewer new images, then add the rest in a later save.";
export const thumbnailSizeError = "Use an image at least 480 × 270 pixels.";
export const thumbnailInvalidError =
  "The image could not be read. Use a valid PNG, JPEG, WebP, GIF, or AVIF image, up to 2 MB for a file or 8 MB for a link.";
/** Reasons that saving the same form again can't succeed. */
export const saveConflicts = {
  stale:
    "This keyset changed since you opened it. Copy your edits, then reload the page to see the latest version.",
  missing:
    "This keyset no longer exists. Copy your edits, check the catalogue, and reapply them to a keyset that is still available.",
  createRetry:
    "An earlier attempt may already have saved this keyset. Copy your edits and check the catalogue before creating another.",
} as const;
export type SaveConflict = keyof typeof saveConflicts;

export const reviewIssues = {
  title: "Review issues",
  toggle: "Review issues",
  count: (count: number) => pluralise`${integer.format(count)} ${[count, "issue"]} to review`,
  loading: "Loading review issues",
  loadError: "Couldn't load this keyset's review issues.",
  retry: "Retry",
  empty: {
    title: "Nothing left to review",
    supporting: "Every issue for this keyset has been dismissed.",
  },
} as const;
