/** The public storage bucket holding keyset images. */
export const keysetImageBucket = "keyset-images";

/**
 * How long browsers and the CDN keep a stored image, in seconds. A stored image's bytes never
 * change: form uploads have random names, and the legacy import's names identify both the legacy
 * image and its format. Encoding images differently needs new names.
 */
export const keysetImageCacheControl = "31536000";

/** The folder in the keyset image bucket for each kind of keyset image. */
export const keysetImageFolders = {
  thumbnail: "thumbnails",
  squareThumbnail: "square-thumbnails",
  supplementalImage: "supplemental-images",
  salesGraph: "sales-graphs",
} as const;

export type KeysetImageKind = keyof typeof keysetImageFolders;

// Images stored before the folders existed are at the bucket root.
const storedImagePath =
  /^(?:(thumbnails|square-thumbnails|supplemental-images|sales-graphs)\/)?([a-f0-9-]{36})\.(?:png|jpg|webp|gif|avif)$/;

/** The path of a new keyset image in its kind's folder. */
export function keysetImagePath({
  kind,
  id,
  extension,
}: {
  kind: KeysetImageKind;
  id: string;
  extension: string;
}) {
  return `${keysetImageFolders[kind]}/${id}.${extension}`;
}

/**
 * Reads a keyset image URL in the bucket, returning its path, folder and file
 * ID, or `undefined` for any other URL. The folder is `undefined` for an image
 * stored at the bucket root, which belongs to no kind and is copied into the
 * right folder when reused.
 */
export function parseStoredImageUrl(url: string, publicRoot: string) {
  if (!url.startsWith(publicRoot)) return undefined;
  const path = url.slice(publicRoot.length);
  const match = storedImagePath.exec(path);
  return match ? { path, folder: match[1], id: match[2]! } : undefined;
}
