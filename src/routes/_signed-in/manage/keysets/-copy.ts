export const create = {
  title: "Add keyset",
  description: "Create a keyset in the Keycaplendar catalogue.",
} as const;

export const edit = {
  title: "Edit keyset",
  description: "Edit a keyset in the Keycaplendar catalogue.",
} as const;

export const saveError = "Could not save the keyset. Try saving again.";
export const staleSaveError =
  "This keyset changed since you opened it. Copy your edits, then reload the page to see the latest version.";
export const missingSaveError =
  "This keyset no longer exists. Copy your edits, check the catalogue, and reapply them to a keyset that is still available.";
export const imageSaveError =
  "Could not save the images. Use publicly accessible image links or PNG, JPEG, WebP, GIF, or AVIF files up to 8 MB each.";
export const thumbnailSizeError = "Use an image at least 480 × 270 pixels.";
export const thumbnailInvalidError =
  "The image could not be read. Use a valid PNG, JPEG, WebP, GIF, or AVIF file up to 8 MB.";
export const createRetryConflict =
  "An earlier attempt may already have saved this keyset. Copy your edits and check the catalogue before creating another.";
