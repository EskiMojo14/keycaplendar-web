import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { argbFromHex, Contrast, lstarFromArgb } from "@material/material-color-utilities";
import { expect, test } from "vite-plus/test";

import { imageToMaterialPalette } from "./image-palette";

test("generates every existing system color token and readable light/dark role pairs", () => {
  const image = { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 255]) };
  const styles = imageToMaterialPalette(image);
  const css = readFileSync(new URL("../styles/palette.gen.css", import.meta.url), "utf8");
  const existingTokens = new Set(css.match(/--md-sys-color-[\w-]+/g));
  for (const token of existingTokens) {
    expect(styles).toHaveProperty(token);
  }
  for (const value of Object.values(styles)) {
    expect(value).toMatch(/^light-dark\(#[\da-f]{6}, #[\da-f]{6}\)$/);
  }
  for (const [background, foreground] of [
    ["primary", "on-primary"],
    ["primary-container", "on-primary-container"],
    ["secondary", "on-secondary"],
    ["tertiary", "on-tertiary"],
    ["error", "on-error"],
    ["surface", "on-surface"],
    ["surface-variant", "on-surface-variant"],
  ]) {
    const backgroundColors = styles[`--md-sys-color-${background}`]?.match(/#[\da-f]{6}/g);
    const foregroundColors = styles[`--md-sys-color-${foreground}`]?.match(/#[\da-f]{6}/g);
    expect(backgroundColors).toHaveLength(2);
    expect(foregroundColors).toHaveLength(2);
    for (const index of [0, 1]) {
      const backgroundHex = backgroundColors?.[index];
      const foregroundHex = foregroundColors?.[index];
      if (!backgroundHex || !foregroundHex) throw new Error("Missing light/dark role pair");
      const backgroundArgb = argbFromHex(backgroundHex);
      const foregroundArgb = argbFromHex(foregroundHex);
      const backgroundTone = lstarFromArgb(backgroundArgb);
      const foregroundTone = lstarFromArgb(foregroundArgb);
      const contrast = Contrast.ratioOfTones(backgroundTone, foregroundTone);
      expect(contrast).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("ignores transparent pixels and respects typed-array offsets without mutating input", () => {
  const buffer = new Uint8Array([0, 255, 0, 255, 255, 0, 0, 255, 0, 0, 255, 254]);
  const pixels = buffer.subarray(4);
  const before = buffer.slice();
  const palette = imageToMaterialPalette({ width: 2, height: 1, data: pixels });
  const redPalette = imageToMaterialPalette({
    width: 1,
    height: 1,
    data: new Uint8ClampedArray([255, 0, 0, 255]),
  });
  expect(palette).toEqual(redPalette);
  expect(buffer).toEqual(before);
});

test("different source images generate different accent colors", () => {
  const red = imageToMaterialPalette({
    width: 1,
    height: 1,
    data: new Uint8Array([255, 0, 0, 255]),
  });
  const blue = imageToMaterialPalette({
    width: 1,
    height: 1,
    data: new Uint8Array([0, 0, 255, 255]),
  });
  expect(blue["--md-sys-color-primary"]).not.toBe(red["--md-sys-color-primary"]);
});

test.each([
  { width: 0, height: 1, data: new Uint8Array() },
  { width: 1.5, height: 1, data: new Uint8Array(6) },
  { width: 1, height: 1, data: new Uint8Array(3) },
  { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 0]) },
  { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 254]) },
  { width: 1, height: 1, data: new Uint8Array(4).fill(255), colorSpace: "display-p3" as const },
])("rejects unusable image data: %j", (image) => {
  expect(() => imageToMaterialPalette(image)).toThrow(RangeError);
});

test("runs in strict Node ESM without DOM globals or bundler resolution", () => {
  const moduleUrl = new URL("./image-palette.ts", import.meta.url).href;
  const output = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `import { imageToMaterialPalette } from ${JSON.stringify(moduleUrl)};
       const palette = imageToMaterialPalette({
         width: 1, height: 1, data: new Uint8Array([255, 0, 0, 255])
       });
       console.log(JSON.stringify(palette));`,
    ],
    { encoding: "utf8" },
  );
  const expected = imageToMaterialPalette({
    width: 1,
    height: 1,
    data: new Uint8Array([255, 0, 0, 255]),
  });
  expect(output.trim()).toBe(JSON.stringify(expected));
});
