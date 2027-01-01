import { argbFromHex, Contrast, lstarFromArgb } from "@material/material-color-utilities";
import { expect, test } from "vite-plus/test";

import { seedToMaterialPalette } from "./image-palette";
import { paletteStyles } from "./palette-link";
import { statusChartColorTokens } from "./status-chart-colors";

const tonesOf = (value: string | undefined) => {
  const [light, dark] = value?.match(/#[0-9a-f]{6}/g) ?? [];
  if (!light || !dark) throw new Error(`Missing light/dark colours in ${value}`);
  return {
    light: lstarFromArgb(argbFromHex(light)),
    dark: lstarFromArgb(argbFromHex(dark)),
  };
};

test.each(["standard", "medium", "high"] as const)(
  "keeps neighbouring statuses apart, and visible on the surface, at %s contrast",
  (contrast) => {
    for (const seed of ["#009688", "#ff0000", "#ffeb3b", "#3f51b5", "#808080"]) {
      const tones = statusChartColorTokens({ contrast, harmonizeWith: seed }).map(({ value }) =>
        tonesOf(value),
      );
      for (const scheme of ["light", "dark"] as const) {
        for (const [index, tone] of tones.slice(1).entries()) {
          // Rounding to hex moves a tone by a fraction.
          expect(Math.abs(tone[scheme] - (tones[index]?.[scheme] ?? 0))).toBeGreaterThan(19);
        }
        for (const style of paletteStyles) {
          const palette = seedToMaterialPalette(seed, contrast, { style });
          const surface = tonesOf(palette["--md-sys-color-surface"])[scheme];
          for (const tone of tones) {
            expect(Contrast.ratioOfTones(tone[scheme], surface)).toBeGreaterThanOrEqual(3);
          }
        }
      }
    }
  },
);
