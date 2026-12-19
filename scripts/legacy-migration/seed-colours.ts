import { extractThumbnailSeed } from "#/routes/_signed-in/manage/keysets/-images.server";

const downloadTimeout = 30_000;
const concurrency = 8;

export type SeedResult =
  | { success: true; seed: string | null }
  | { success: false; reason: string };

async function seedFromUrl(url: string): Promise<SeedResult> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(downloadTimeout) });
    if (!response.ok) return { success: false, reason: `HTTP ${response.status}` };
    const bytes = Buffer.from(await response.arrayBuffer());
    return { success: true, seed: await extractThumbnailSeed(bytes) };
  } catch (error) {
    return { success: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

/** Extracts each thumbnail's seed colour as the keyset form does, a few at a time. */
export async function extractSeedColours(
  thumbnails: ReadonlyMap<string, string>,
  onProgress: (done: number) => void,
) {
  const results = new Map<string, SeedResult>();
  const queue = [...thumbnails];
  async function work() {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [keysetId, url] = next;
      results.set(keysetId, await seedFromUrl(url));
      onProgress(results.size);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, work));
  return results;
}
