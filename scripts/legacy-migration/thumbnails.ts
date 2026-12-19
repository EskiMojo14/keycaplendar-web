import pMap from "p-map";
// oxlint-disable-next-line e18e/ban-dependencies -- Node only generates random UUIDs; this needs name-based version 5 UUIDs.
import { v5 as uuidv5, validate as isUuid, version as uuidVersion } from "uuid";

import {
  extractThumbnailSeed,
  readKeysetImage,
} from "#/routes/_signed-in/manage/keysets/-images.server";

/**
 * Names a legacy thumbnail's stored copy with a name-based (version 5) UUID of
 * its legacy URL. The keyset form names uploads with random version 4 UUIDs,
 * so the import can recognise its own copies.
 */
export function legacyThumbnailId(source: string) {
  return uuidv5(source, uuidv5.URL);
}

// Matches the stored image names the keyset form accepts.
const storedPath = /^([a-f0-9-]{36})\.(png|jpg|webp|gif|avif)$/;

/** The storage path of an import-owned thumbnail copy, if the URL is one. */
export function importedThumbnailPath(url: string, publicRoot: string) {
  if (!url.startsWith(publicRoot)) return undefined;
  const path = url.slice(publicRoot.length);
  const id = storedPath.exec(path)?.[1];
  return id !== undefined && isUuid(id) && uuidVersion(id) === 5 ? path : undefined;
}

/** Whether a thumbnail URL is the stored copy of a legacy thumbnail. */
export function isStoredCopy({
  url,
  source,
  publicRoot,
}: {
  url: string;
  source: string;
  publicRoot: string;
}) {
  return (
    importedThumbnailPath(url, publicRoot)?.startsWith(`${legacyThumbnailId(source)}.`) ?? false
  );
}

export type ThumbnailCopy =
  | { success: true; url: string; seed: string | null }
  | { success: false; reason: string };

const downloadTimeout = 30_000;
const concurrency = 8;

/**
 * Copies legacy thumbnails to storage and extracts their seed colours, a few
 * at a time, retrying failures once. Keysets sharing a thumbnail share one copy.
 */
export async function copyThumbnails({
  sources,
  upload,
  onProgress,
}: {
  /** Legacy thumbnail URLs by keyset ID. */
  sources: ReadonlyMap<string, string>;
  /** Stores an image and returns its public URL. */
  upload: (path: string, bytes: Buffer, contentType: string) => Promise<string>;
  onProgress: (done: number) => void;
}) {
  const copies = new Map<string, ThumbnailCopy>();
  async function copy(source: string): Promise<ThumbnailCopy> {
    try {
      const image = await readKeysetImage(source, AbortSignal.timeout(downloadTimeout));
      const path = `${legacyThumbnailId(source)}.${image.extension}`;
      const [url, seed] = await Promise.all([
        upload(path, image.bytes, image.type),
        extractThumbnailSeed(image.bytes),
      ]);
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

  // Retry failures once, one at a time, since most are transient network errors.
  for (const [source, result] of copies) {
    if (!result.success) copies.set(source, await copy(source));
  }

  return new Map(
    Array.from(sources, ([keysetId, source]): [string, ThumbnailCopy] => [
      keysetId,
      copies.get(source)!,
    ]),
  );
}
