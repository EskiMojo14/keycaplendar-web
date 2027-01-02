import { decimal } from "#/shared/lib/intl/numbers";

import type { KeysetImageKind } from "./-image-paths";

/** The kinds of image editors upload. Square thumbnails are cropped from the thumbnail. */
export type UploadedImageKind = Exclude<KeysetImageKind, "squareThumbnail">;

const megabyte = 1024 * 1024;

/**
 * The largest file, in bytes, that can be uploaded for each kind of image. Images added by URL have
 * a higher limit, since the server downloads those itself.
 */
export const imageUploadLimits: Readonly<Record<UploadedImageKind, number>> = {
  thumbnail: 2 * megabyte,
  salesGraph: 2 * megabyte,
  supplementalImage: 4 * megabyte,
};

/**
 * The most bytes of new files in one save. Netlify limits a request to 6 MB, which holds about
 * 4.5 MB of files once encoded, along with the other fields.
 */
export const totalUploadLimit = 4 * megabyte;

export const formatMegabytes = (bytes: number) => `${decimal.format(bytes / megabyte)} MB`;

type ImageValue = File | string | null | undefined;

export function exceedsUploadLimit(image: ImageValue, kind: UploadedImageKind) {
  return image instanceof File && image.size > imageUploadLimits[kind];
}

interface KeysetImages {
  thumbnail: ImageValue;
  salesImages: ReadonlyArray<ImageValue>;
  supplementalImages: ReadonlyArray<ImageValue>;
}

/**
 * Whether the new files are too large to save together. Files over their own limit are left out, as
 * they have their own error. One thumbnail always fits, so this is only true when there are new
 * sales or supplemental images.
 */
export function exceedsTotalUploadLimit({
  thumbnail,
  salesImages,
  supplementalImages,
}: KeysetImages) {
  let total = 0;
  const add = (image: ImageValue, kind: UploadedImageKind) => {
    if (image instanceof File && !exceedsUploadLimit(image, kind)) total += image.size;
  };
  add(thumbnail, "thumbnail");
  for (const image of salesImages) add(image, "salesGraph");
  for (const image of supplementalImages) add(image, "supplementalImage");
  return total > totalUploadLimit;
}
