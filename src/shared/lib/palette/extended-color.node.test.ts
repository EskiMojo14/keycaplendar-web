import { argbFromHex, Contrast, lstarFromArgb } from "@material/material-color-utilities";
import { expect, test } from "vite-plus/test";

import { extendedColorTokens } from "./extended-color";

test.each(["#ff0000", "#0000ff", "#808080"])(
  "generates four readable light and dark roles for %s at each contrast",
  (hex) => {
    for (const contrast of ["standard", "medium", "high"] as const) {
      const tokens = extendedColorTokens(hex, contrast);
      expect(Object.keys(tokens)).toEqual([
        "color",
        "onColor",
        "colorContainer",
        "onColorContainer",
      ]);

      for (const [background, foreground] of [
        [tokens.color, tokens.onColor],
        [tokens.colorContainer, tokens.onColorContainer],
      ] as const) {
        expect(background).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
        expect(foreground).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
        const backgrounds = background.match(/#[0-9a-f]{6}/g);
        const foregrounds = foreground.match(/#[0-9a-f]{6}/g);
        for (const index of [0, 1]) {
          const backgroundHex = backgrounds?.[index];
          const foregroundHex = foregrounds?.[index];
          if (!backgroundHex || !foregroundHex) throw new Error("Missing light/dark role pair");
          const backgroundTone = lstarFromArgb(argbFromHex(backgroundHex));
          const foregroundTone = lstarFromArgb(argbFromHex(foregroundHex));
          expect(Contrast.ratioOfTones(backgroundTone, foregroundTone)).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  },
);

test("uses the supplied colour and contrast to generate the roles", () => {
  const red = extendedColorTokens("#ff0000");
  expect(red).toEqual(extendedColorTokens("#ff0000", "standard"));
  expect(red.color).not.toBe(extendedColorTokens("#0000ff").color);
  expect(red.color).not.toBe(extendedColorTokens("#ff0000", "high").color);
});

test.each(["#fff", "#ff000080", "#FF0000", "#xx0000", "#ff0000\n"])(
  "rejects an invalid colour: %j",
  (hex) => {
    expect(() => extendedColorTokens(hex)).toThrow(RangeError);
  },
);
