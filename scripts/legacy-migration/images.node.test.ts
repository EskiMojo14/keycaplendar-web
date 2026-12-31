import sharp from "sharp";
import { describe, expect, it } from "vite-plus/test";

import type { KeysetImageKind } from "#/routes/_signed-in/manage/keysets/-image-paths";

import {
  copyImages,
  imageCopyId,
  importedImagePath,
  isCurrentCopy,
  isStoredCopy,
  legacyImageId,
  storedSalesGraphs,
} from "./images";

const publicRoot = "https://project.supabase.co/storage/v1/object/public/keyset-images/";
const source =
  "https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fa.png";

describe("legacyImageId", () => {
  it("derives a stable version 5 UUID from the legacy URL", () => {
    const id = legacyImageId(source);
    expect(id).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-5[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    expect(legacyImageId(source)).toBe(id);
    expect(legacyImageId(`${source}?v=2`)).not.toBe(id);
  });
});

describe("importedImagePath", () => {
  it.each(["thumbnails/", "square-thumbnails/", "sales-graphs/", "supplemental-images/", ""])(
    "recognises the import's own copies in %s, whatever their format",
    (folder) => {
      const path = `${folder}${legacyImageId(source)}.jpg`;
      expect(importedImagePath(`${publicRoot}${path}`, publicRoot)).toBe(path);
    },
  );

  it.each([
    ["a form upload", `${publicRoot}thumbnails/${crypto.randomUUID()}.png`],
    ["another folder", `${publicRoot}other/${legacyImageId(source)}.png`],
    ["an unsupported name", `${publicRoot}thumbnails/${legacyImageId(source)}.bmp`],
    ["another host", `https://example.com/thumbnails/${legacyImageId(source)}.png`],
  ])("ignores %s", (_, url) => {
    expect(importedImagePath(url, publicRoot)).toBeUndefined();
  });
});

describe("isCurrentCopy", () => {
  it("accepts WebP thumbnails, and sales graphs with an encoded copy's name", () => {
    const isCurrent = (path: string, kind: KeysetImageKind) =>
      isCurrentCopy({ url: `${publicRoot}${path}`, source, kind, publicRoot });
    const id = legacyImageId(source);
    expect(isCurrent(`thumbnails/${id}.webp`, "thumbnail")).toBe(true);
    expect(isCurrent(`thumbnails/${id}.jpg`, "thumbnail")).toBe(false);
    const encodedId = imageCopyId(source, "salesGraph");
    expect(isCurrent(`sales-graphs/${encodedId}.webp`, "salesGraph")).toBe(true);
    expect(isCurrent(`sales-graphs/${encodedId}.png`, "salesGraph")).toBe(true);
    expect(isCurrent(`sales-graphs/${id}.webp`, "salesGraph")).toBe(false);
  });
});

describe("copyImages", () => {
  async function copySalesGraph(storedPath: string) {
    const graph = await sharp({
      create: { width: 600, height: 300, channels: 3, background: "#4285f4" },
    })
      .webp({ quality: 100, effort: 0 })
      .toBuffer();
    const downloaded: Array<string> = [];
    const uploaded: Array<string> = [];
    const copies = await copyImages({
      kind: "salesGraph",
      // Downloading this would fail, as its host is not public.
      sources: new Map([["keyset", privateSource]]),
      findStoredSalesGraph: storedSalesGraphs([null, `${publicRoot}${storedPath}`], publicRoot),
      download: async (path) => {
        downloaded.push(path);
        return new Blob([new Uint8Array(graph)]);
      },
      upload: async (path) => {
        uploaded.push(path);
        return `${publicRoot}${path}`;
      },
      onProgress: () => {},
    });
    return { copy: copies.get("keyset"), downloaded, uploaded };
  }
  const privateSource = "http://127.0.0.1/graph.webp";
  const encodedId = imageCopyId(privateSource, "salesGraph");

  it.each(["sales-graphs/", ""])(
    "encodes a sales graph from its stored copy in %s under a new name",
    async (folder) => {
      const storedPath = `${folder}${legacyImageId(privateSource)}.webp`;
      const { copy, downloaded, uploaded } = await copySalesGraph(storedPath);
      const path = `sales-graphs/${encodedId}.webp`;
      expect(copy).toEqual({ success: true, url: `${publicRoot}${path}`, seed: null });
      expect(downloaded).toEqual([storedPath]);
      expect(uploaded).toEqual([path]);
    },
  );

  it("reuses a sales graph that is already encoded", async () => {
    const storedPath = `sales-graphs/${encodedId}.webp`;
    const { copy, downloaded, uploaded } = await copySalesGraph(storedPath);
    expect(copy).toEqual({ success: true, url: `${publicRoot}${storedPath}`, seed: null });
    expect(downloaded).toEqual([]);
    expect(uploaded).toEqual([]);
  });
});

describe("isStoredCopy", () => {
  it("matches the copy of the same legacy image of the same kind only", () => {
    const url = `${publicRoot}sales-graphs/${legacyImageId(source)}.png`;
    expect(isStoredCopy({ url, source, kind: "salesGraph", publicRoot })).toBe(true);
    const encodedUrl = `${publicRoot}sales-graphs/${imageCopyId(source, "salesGraph")}.webp`;
    expect(isStoredCopy({ url: encodedUrl, source, kind: "salesGraph", publicRoot })).toBe(true);
    expect(isStoredCopy({ url, source, kind: "thumbnail", publicRoot })).toBe(false);
    expect(isStoredCopy({ url, source: `${source}?v=2`, kind: "salesGraph", publicRoot })).toBe(
      false,
    );
    expect(isStoredCopy({ url: source, source, kind: "salesGraph", publicRoot })).toBe(false);
    const rootCopy = `${publicRoot}${legacyImageId(source)}.png`;
    expect(isStoredCopy({ url: rootCopy, source, kind: "salesGraph", publicRoot })).toBe(false);
  });
});
