import { describe, expect, it } from "vite-plus/test";

import { importedThumbnailPath, isStoredCopy, legacyThumbnailId } from "./thumbnails";

const publicRoot = "https://project.supabase.co/storage/v1/object/public/keyset-images/";
const source =
  "https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Fa.png";

describe("legacyThumbnailId", () => {
  it("derives a stable version 5 UUID from the legacy URL", () => {
    const id = legacyThumbnailId(source);
    expect(id).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-5[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
    expect(legacyThumbnailId(source)).toBe(id);
    expect(legacyThumbnailId(`${source}?v=2`)).not.toBe(id);
  });
});

describe("importedThumbnailPath", () => {
  it("recognises the import's own copies, whatever their format", () => {
    const path = `${legacyThumbnailId(source)}.jpg`;
    expect(importedThumbnailPath(`${publicRoot}${path}`, publicRoot)).toBe(path);
  });

  it.each([
    ["a form upload", `${publicRoot}${crypto.randomUUID()}.png`],
    ["an unsupported name", `${publicRoot}${legacyThumbnailId(source)}.bmp`],
    ["another host", `https://example.com/${legacyThumbnailId(source)}.png`],
  ])("ignores %s", (_, url) => {
    expect(importedThumbnailPath(url, publicRoot)).toBeUndefined();
  });
});

describe("isStoredCopy", () => {
  it("matches the copy of the same legacy thumbnail only", () => {
    const url = `${publicRoot}${legacyThumbnailId(source)}.png`;
    expect(isStoredCopy({ url, source, publicRoot })).toBe(true);
    expect(isStoredCopy({ url, source: `${source}?v=2`, publicRoot })).toBe(false);
    expect(isStoredCopy({ url: source, source, publicRoot })).toBe(false);
  });
});
