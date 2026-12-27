import { describe, expect, it } from "vite-plus/test";

import { importedImagePath, isCurrentFormat, isStoredCopy, legacyImageId } from "./images";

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
  it.each(["thumbnails/", "sales-graphs/", "supplemental-images/", ""])(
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

describe("isCurrentFormat", () => {
  it("accepts only WebP thumbnails, and sales graphs in any format but PNG", () => {
    const id = legacyImageId(source);
    expect(isCurrentFormat(`${publicRoot}thumbnails/${id}.webp`, "thumbnail")).toBe(true);
    expect(isCurrentFormat(`${publicRoot}thumbnails/${id}.jpg`, "thumbnail")).toBe(false);
    expect(isCurrentFormat(`${publicRoot}sales-graphs/${id}.webp`, "salesGraph")).toBe(true);
    expect(isCurrentFormat(`${publicRoot}sales-graphs/${id}.jpg`, "salesGraph")).toBe(true);
    expect(isCurrentFormat(`${publicRoot}sales-graphs/${id}.png`, "salesGraph")).toBe(false);
  });
});

describe("isStoredCopy", () => {
  it("matches the copy of the same legacy image of the same kind only", () => {
    const url = `${publicRoot}sales-graphs/${legacyImageId(source)}.png`;
    expect(isStoredCopy({ url, source, kind: "salesGraph", publicRoot })).toBe(true);
    expect(isStoredCopy({ url, source, kind: "thumbnail", publicRoot })).toBe(false);
    expect(isStoredCopy({ url, source: `${source}?v=2`, kind: "salesGraph", publicRoot })).toBe(
      false,
    );
    expect(isStoredCopy({ url: source, source, kind: "salesGraph", publicRoot })).toBe(false);
    const rootCopy = `${publicRoot}${legacyImageId(source)}.png`;
    expect(isStoredCopy({ url: rootCopy, source, kind: "salesGraph", publicRoot })).toBe(false);
  });
});
