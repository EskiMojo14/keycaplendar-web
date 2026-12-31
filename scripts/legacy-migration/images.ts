import pMap from "p-map";
// oxlint-disable-next-line e18e/ban-dependencies -- Node only generates random UUIDs; this needs name-based version 5 UUIDs.
import { v5 as uuidv5, version as uuidVersion } from "uuid";

import {
  type KeysetImageKind,
  keysetImageFolders,
  keysetImagePath,
  parseStoredImageUrl,
} from "#/routes/_signed-in/manage/keysets/-image-paths";
import {
  encodeSalesImage,
  encodeThumbnail,
  extractThumbnailSeed,
  readKeysetImage,
  thumbnailExtension,
} from "#/routes/_signed-in/manage/keysets/-images.server";
import { promiseAllKeyed } from "#/utils";

/**
 * Names a legacy image's stored copy with a name-based (version 5) UUID of its
 * legacy URL. The keyset form names uploads with random version 4 UUIDs, so
 * the import can recognise its own copies.
 */
export function legacyImageId(source: string) {
  return uuidv5(source, uuidv5.URL);
}

/**
 * Names the stored copy of a legacy image of one kind. Sales graphs stored before the import
 * encoded them are named with `legacyImageId`, so encoded ones have their own names: a stored
 * path's bytes are cached for a year and must never change.
 */
export function imageCopyId(source: string, kind: KeysetImageKind) {
  const id = legacyImageId(source);
  return kind === "salesGraph" ? uuidv5("webp", id) : id;
}

/** The storage path of an import-owned image copy, if the URL is one. */
export function importedImagePath(url: string, publicRoot: string) {
  const stored = parseStoredImageUrl(url, publicRoot);
  return stored && uuidVersion(stored.id) === 5 ? stored.path : undefined;
}

/** Whether an image URL is the stored copy of a legacy image of that kind. */
export function isStoredCopy({
  url,
  source,
  kind,
  publicRoot,
}: {
  url: string;
  source: string;
  kind: KeysetImageKind;
  publicRoot: string;
}) {
  const stored = parseStoredImageUrl(url, publicRoot);
  return (
    stored?.folder === keysetImageFolders[kind] &&
    (stored.id === imageCopyId(source, kind) || stored.id === legacyImageId(source))
  );
}

/**
 * Whether a stored copy is encoded as the import now stores it. Thumbnails and their square
 * crops are always WebP. Sales
 * graphs can keep another format when it is smaller, so their names tell instead.
 */
export function isCurrentCopy({
  url,
  source,
  kind,
  publicRoot,
}: {
  url: string;
  source: string;
  kind: KeysetImageKind;
  publicRoot: string;
}) {
  if (kind !== "salesGraph") return url.endsWith(`.${thumbnailExtension}`);
  return parseStoredImageUrl(url, publicRoot)?.id === imageCopyId(source, kind);
}

/**
 * Finds stored sales graphs by legacy URL among those keysets use, including copies at the bucket
 * root from before the folders existed. The legacy image may since have gone from its host, or been
 * replaced with a placeholder, so a stored copy is preferred to downloading it again.
 */
export function storedSalesGraphs(urls: Iterable<string | null>, publicRoot: string) {
  const stored = new Map<string, { url: string; path: string }>();
  for (const url of urls) {
    const image = url === null ? undefined : parseStoredImageUrl(url, publicRoot);
    if (url === null || !image) continue;
    if (image.folder !== undefined && image.folder !== keysetImageFolders.salesGraph) continue;
    stored.set(image.id, { url, path: image.path });
  }
  return (source: string) => {
    const current = stored.get(imageCopyId(source, "salesGraph"));
    if (current) return { ...current, isCurrent: true };
    const earlier = stored.get(legacyImageId(source));
    return earlier && { ...earlier, isCurrent: false };
  };
}

export type ImageCopy =
  | { success: true; url: string; seed: string | null }
  | { success: false; reason: string };

const downloadTimeout = 30_000;
const concurrency = 8;

/**
 * Copies legacy images of one kind to storage, a few at a time, retrying
 * failures once. Images are encoded for the web, and thumbnails have their seed
 * colours extracted from the legacy image. Keysets sharing an image share one
 * copy. A sales graph that is already stored is reused, or encoded from its
 * stored copy, rather than downloaded from its legacy URL.
 */
export async function copyImages({
  kind,
  sources,
  findStoredSalesGraph,
  download,
  upload,
  onProgress,
}: {
  kind: KeysetImageKind;
  /** Legacy image URLs by keyset ID. */
  sources: ReadonlyMap<string, string>;
  findStoredSalesGraph: ReturnType<typeof storedSalesGraphs>;
  /** Reads a stored image. */
  download: (path: string) => Promise<Blob>;
  /** Stores an image and returns its public URL. */
  upload: (path: string, bytes: Buffer, contentType: string) => Promise<string>;
  onProgress: (done: number) => void;
}) {
  const copies = new Map<string, ImageCopy>();
  async function copy(source: string): Promise<ImageCopy> {
    try {
      const existing = kind === "salesGraph" ? findStoredSalesGraph(source) : undefined;
      if (existing?.isCurrent) return { success: true, url: existing.url, seed: null };
      const image = await readKeysetImage(
        existing ? new File([await download(existing.path)], existing.path) : source,
        AbortSignal.timeout(downloadTimeout),
      );
      let stored = image;
      if (kind === "thumbnail" || kind === "squareThumbnail")
        stored = await encodeThumbnail(image.bytes);
      else if (kind === "salesGraph") stored = await encodeSalesImage(image);
      const path = keysetImagePath({
        kind,
        id: imageCopyId(source, kind),
        extension: stored.extension,
      });
      const { url, seed } = await promiseAllKeyed({
        url: upload(path, stored.bytes, stored.type),
        seed: kind === "thumbnail" ? extractThumbnailSeed(image.bytes) : null,
      });
      return { success: true, url, seed };
    } catch (error) {
      return { success: false, reason: error instanceof Error ? error.message : String(error) };
    }
  }

  let done = 0;
  await pMap(
    new Set(sources.values()),
    async (source) => {
      copies.set(source, await copy(source));
      onProgress(++done);
    },
    { concurrency },
  );

  // Retry failures once, since most are transient network errors.
  const failed = [...copies].filter(([, result]) => !result.success).map(([source]) => source);
  await pMap(
    failed,
    async (source) => {
      copies.set(source, await copy(source));
    },
    { concurrency },
  );

  return new Map(
    Array.from(sources, ([keysetId, source]): [string, ImageCopy] => [
      keysetId,
      copies.get(source)!,
    ]),
  );
}
