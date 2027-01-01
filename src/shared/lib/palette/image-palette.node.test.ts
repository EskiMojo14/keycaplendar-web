import * as fs from "node:fs";

import { argbFromHex, Contrast, Hct, lstarFromArgb } from "@material/material-color-utilities";
import { every } from "mix-n-matchers/utilities";
import { assert, expect, test } from "vite-plus/test";

import {
  imageToMaterialPalette,
  imageToMaterialPalettes,
  imageToSeedColor,
  imageToSeedColors,
  seedToMaterialPalette,
  seedToMaterialPalettes,
} from "./image-palette";

test("generates every existing system color token and readable light/dark role pairs", () => {
  const image = { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 255]) };
  const styles = imageToMaterialPalette(image);
  assert.ok(styles);
  const css = fs.readFileSync(new URL("../../styles/palette.gen.css", import.meta.url), "utf8");
  // Chart colours come from the harmonised colours instead.
  const existingTokens = new Set(
    [...css.matchAll(/^\s*(--md-sys-color-(?!chart-)[\w-]+):/gm)].flatMap((match) =>
      match[1] ? [match[1]] : [],
    ),
  );
  every(existingTokens, (token) => {
    expect(styles).toHaveProperty(token);
  });
  for (const [property, value] of Object.entries(styles)) {
    expect(value).toMatch(
      property.includes("-is-light-in-")
        ? /^[01]$/
        : property.endsWith("-is-light")
          ? /^calc\(var\(--[\w-]+-is-light-in-light\) \+ \(var\(--[\w-]+-is-light-in-dark\) - var\(--[\w-]+-is-light-in-light\)\) \* var\(--md-sys-color-scheme-is-dark, 0\)\)$/
          : /^light-dark\(#[\da-f]{6}, #[\da-f]{6}\)$/,
    );
  }
  expect(styles["--md-sys-color-on-primary-is-light-in-light"]).toBe("1");
  expect(styles["--md-sys-color-on-primary-is-light-in-dark"]).toBe("0");
  for (const [background, foreground] of [
    ["primary", "on-primary"],
    ["primary-container", "on-primary-container"],
    ["secondary", "on-secondary"],
    ["tertiary", "on-tertiary"],
    ["error", "on-error"],
    ["surface", "on-surface"],
    ["surface-container-highest", "on-surface-variant"],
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

test("generates complete standard, medium, and high contrast palettes from one image", () => {
  const image = { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 255]) };
  const palettes = imageToMaterialPalettes(image);
  assert.ok(palettes);
  expect(palettes.standard).toEqual(imageToMaterialPalette(image));
  expect(palettes.medium["--md-sys-color-primary"]).toBe("light-dark(#6e3027, #ffb4a8)");
  expect(palettes.high["--md-sys-color-primary"]).toBe("light-dark(#46120b, #ffded9)");

  for (const palette of [palettes.medium, palettes.high]) {
    expect(Object.keys(palette).toSorted()).toEqual(Object.keys(palettes.standard).toSorted());
    for (const [property, value] of Object.entries(palette)) {
      const pattern = property.includes("-is-light-in-")
        ? /^[01]$/
        : property.endsWith("-is-light")
          ? /^calc\(.*--md-sys-color-scheme-is-dark.*\)$/
          : /^light-dark\(#[\da-f]{6}, #[\da-f]{6}\)$/;
      expect(value).toMatch(pattern);
    }
  }
  // Container roles swap lightness at high contrast.
  expect(palettes.standard["--md-sys-color-on-primary-container-is-light-in-light"]).toBe("0");
  expect(palettes.high["--md-sys-color-on-primary-container-is-light-in-light"]).toBe("1");

  for (const palette of [palettes.medium, palettes.high]) {
    const backgrounds = palette["--md-sys-color-primary"]?.match(/#[\da-f]{6}/g);
    const foregrounds = palette["--md-sys-color-on-primary"]?.match(/#[\da-f]{6}/g);
    expect(backgrounds).toHaveLength(2);
    expect(foregrounds).toHaveLength(2);
    for (const index of [0, 1]) {
      const background = backgrounds?.[index];
      const foreground = foregrounds?.[index];
      if (!background || !foreground) throw new Error("Missing light/dark role pair");
      const backgroundTone = lstarFromArgb(argbFromHex(background));
      const foregroundTone = lstarFromArgb(argbFromHex(foreground));
      expect(Contrast.ratioOfTones(backgroundTone, foregroundTone)).toBeGreaterThanOrEqual(7);
    }
  }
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
  assert.ok(red && blue);
  expect(blue["--md-sys-color-primary"]).not.toBe(red["--md-sys-color-primary"]);
});

test("rebuilds the image palettes at every contrast from a stored seed", () => {
  const image = { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 255]) };
  const seedColor = imageToSeedColor(image);
  assert.ok(seedColor);
  expect(seedColor).toBe("#ff0000");
  const palettes = imageToMaterialPalettes(image);
  assert.ok(palettes);
  expect(seedToMaterialPalettes(seedColor)).toEqual(palettes);
  expect(seedToMaterialPalette(seedColor)).toEqual(palettes.standard);
  expect(seedToMaterialPalette(seedColor, "medium")).toEqual(palettes.medium);
  expect(seedToMaterialPalette(seedColor, "high")).toEqual(palettes.high);
});

test("uses a separate tertiary seed at every contrast without changing the primary palette", () => {
  const normal = seedToMaterialPalettes("#514064");
  const accented = seedToMaterialPalettes("#514064", { tertiarySeed: "#eec06e" });

  for (const contrast of ["standard", "medium", "high"] as const) {
    const palette = accented[contrast];
    expect(seedToMaterialPalette("#514064", contrast, { tertiarySeed: "#eec06e" })).toEqual(
      palette,
    );
    const unchangedRoles = Object.entries(palette).filter(
      ([property]) => !property.includes("tertiary"),
    );
    const originalRoles = Object.entries(normal[contrast]).filter(
      ([property]) => !property.includes("tertiary"),
    );
    expect(unchangedRoles).toEqual(originalRoles);
    expect(palette["--md-sys-color-tertiary"]).not.toBe(
      normal[contrast]["--md-sys-color-tertiary"],
    );
    for (const [background, foreground] of [
      ["tertiary", "on-tertiary"],
      ["tertiary-container", "on-tertiary-container"],
    ]) {
      const backgrounds = palette[`--md-sys-color-${background}`]?.match(/#[\da-f]{6}/g);
      const foregrounds = palette[`--md-sys-color-${foreground}`]?.match(/#[\da-f]{6}/g);
      expect(backgrounds).toHaveLength(2);
      expect(foregrounds).toHaveLength(2);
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
});

const lightPrimary = (seed: string, preservePrimaryChroma: boolean) =>
  seedToMaterialPalette(seed, "standard", { preservePrimaryChroma })[
    "--md-sys-color-primary"
  ]?.match(/#[\da-f]{6}/)?.[0];

test("keeps a primary seed's chroma only when asked", () => {
  expect(lightPrimary("#ff0000", false)).toBe("#914b41");
  expect(lightPrimary("#ff0000", true)).toBe("#c20100");
  expect(lightPrimary("#808080", false)).toBe("#006975");
  expect(lightPrimary("#808080", true)).toBe("#5f5f5f");
});

test("keeps a palette from an assigned grey free of other hues", () => {
  const palettes = seedToMaterialPalettes("#1a1a1a", { preservePrimaryChroma: true });
  for (const palette of [palettes.standard, palettes.medium, palettes.high]) {
    for (const role of ["primary", "secondary-container", "tertiary-container", "surface"]) {
      const colors = palette[`--md-sys-color-${role}`]?.match(/#[\da-f]{6}/g) ?? [];
      expect(colors).toHaveLength(2);
      for (const color of colors) expect(Hct.fromInt(argbFromHex(color)).chroma).toBeLessThan(4);
    }
  }
});

test("doesn't invent another hue for an assigned primary without an accent", () => {
  const palette = seedToMaterialPalette("#00695c", "standard", { preservePrimaryChroma: true });
  const hues = ["primary", "tertiary"].map((role) => {
    const [light] = palette[`--md-sys-color-${role}`]?.match(/#[\da-f]{6}/) ?? [];
    return Hct.fromInt(argbFromHex(light ?? "")).hue;
  });
  expect(Math.abs((hues[0] ?? 0) - (hues[1] ?? 180))).toBeLessThan(5);
});

test.each(["#dfcde7", "#c62828", "#f2c500", "#1a1a1a", "#808080", "#ffffff"])(
  "keeps text readable in a palette from the assigned primary %s",
  (seed) => {
    const palettes = seedToMaterialPalettes(seed, { preservePrimaryChroma: true });
    for (const palette of [palettes.standard, palettes.medium, palettes.high]) {
      for (const background of ["primary", "primary-container", "tertiary-container", "surface"]) {
        const backgrounds = palette[`--md-sys-color-${background}`]?.match(/#[\da-f]{6}/g) ?? [];
        const foregrounds = palette[`--md-sys-color-on-${background}`]?.match(/#[\da-f]{6}/g) ?? [];
        expect(backgrounds).toHaveLength(2);
        for (const [index, color] of backgrounds.entries()) {
          const contrast = Contrast.ratioOfTones(
            lstarFromArgb(argbFromHex(color)),
            lstarFromArgb(argbFromHex(foregrounds[index] ?? "")),
          );
          expect(contrast).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  },
);

test("gives a generated tertiary the same chroma as the primary", () => {
  expect(seedToMaterialPalette("#3f51b5")["--md-sys-color-tertiary"]).toMatch(
    /^light-dark\(#834d77, /,
  );
});

test("returns no seed or palette for a grayscale image", () => {
  const image = { width: 1, height: 1, data: new Uint8Array([128, 128, 128, 255]) };
  expect(imageToSeedColor(image)).toBeNull();
  expect(imageToSeedColors(image)).toEqual([]);
  expect(imageToMaterialPalette(image)).toBeNull();
  expect(imageToMaterialPalettes(image)).toBeNull();
});

test("offers up to four distinct image colours, ranked with the default seed first", () => {
  const image = {
    width: 4,
    height: 1,
    data: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 0, 255]),
  };
  const seeds = imageToSeedColors(image);
  expect(seeds).toHaveLength(4);
  expect(new Set(seeds).size).toBe(4);
  expect(seeds[0]).toBe(imageToSeedColor(image));
});

test("offers only the available candidate for a single-colour image", () => {
  const image = { width: 1, height: 1, data: new Uint8Array([66, 133, 244, 255]) };
  expect(imageToSeedColors(image)).toEqual(["#4285f4"]);
});

test("keeps Google Blue when it really is the best color in the image", () => {
  const image = { width: 1, height: 1, data: new Uint8Array([66, 133, 244, 255]) };
  expect(imageToSeedColor(image)).toBe("#4285f4");
});

test("can still generate a palette from an explicitly stored gray seed", () => {
  const grayPalette = seedToMaterialPalette("#808080");
  expect(grayPalette["--md-sys-color-primary"]).toBe("light-dark(#006975, #82d3e0)");
});

test.each(["#fff", "#ff000080", "#FF0000", "#xx0000", "#ff0000\n"])(
  "rejects a seed that is not in the persisted color format: %j",
  (seedColor) => {
    expect(() => seedToMaterialPalette(seedColor)).toThrow(RangeError);
    expect(() => seedToMaterialPalettes(seedColor)).toThrow(RangeError);
    expect(() => seedToMaterialPalette("#ff0000", "standard", { tertiarySeed: seedColor })).toThrow(
      RangeError,
    );
    expect(() => seedToMaterialPalettes("#ff0000", { tertiarySeed: seedColor })).toThrow(
      RangeError,
    );
  },
);

test.each([
  { width: 0, height: 1, data: new Uint8Array() },
  { width: 1.5, height: 1, data: new Uint8Array(6) },
  { width: 1, height: 1, data: new Uint8Array(3) },
  { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 0]) },
  { width: 1, height: 1, data: new Uint8Array([255, 0, 0, 254]) },
  { width: 1, height: 1, data: new Uint8Array(4).fill(255), colorSpace: "display-p3" as const },
])("rejects unusable image data: %j", (image) => {
  expect(() => imageToSeedColor(image)).toThrow(RangeError);
  expect(() => imageToMaterialPalette(image)).toThrow(RangeError);
  expect(() => imageToMaterialPalettes(image)).toThrow(RangeError);
});

const styles = ["neutral", "vibrant", "expressive"] as const;

const lightAndDark = (value: string | undefined) => {
  const [light, dark] = value?.match(/#[0-9a-f]{6}/g) ?? [];
  assert.ok(light && dark);
  return [light, dark] as const;
};

const hct = (hex: string) => Hct.fromInt(argbFromHex(hex));

test("each style sets how strong a chosen accent is, but keeps its hue", () => {
  const gold = hct("#eec06e");
  const chromas = (["neutral", "tonal", "vibrant"] as const).map((style) => {
    const palette = seedToMaterialPalette("#dfcde7", "standard", {
      tertiarySeed: "#eec06e",
      preservePrimaryChroma: true,
      style,
    });
    const container = hct(lightAndDark(palette["--md-sys-color-tertiary-container"])[0]);
    const hueShift = Math.abs(container.hue - gold.hue);
    expect(hueShift).toBeLessThan(8);
    return container.chroma;
  });
  expect(chromas).toEqual(chromas.toSorted((a, b) => a - b));
});

test.each(styles)("keeps assigned greys grey in the %s style", (style) => {
  for (const seed of ["#1a1a1a", "#808080", "#ffffff"]) {
    const palette = seedToMaterialPalette(seed, "standard", {
      preservePrimaryChroma: true,
      style,
    });
    for (const role of ["primary", "secondary-container", "tertiary-container", "surface"]) {
      for (const color of lightAndDark(palette[`--md-sys-color-${role}`])) {
        expect(hct(color).chroma, `${seed} ${role}`).toBeLessThan(6);
      }
    }
  }
  const accented = seedToMaterialPalette("#c62828", "standard", {
    tertiarySeed: "#2b2b2b",
    preservePrimaryChroma: true,
    style,
  });
  for (const color of lightAndDark(accented["--md-sys-color-tertiary-container"])) {
    expect(hct(color).chroma).toBeLessThan(6);
  }
});

test.each(styles)("keeps text readable in the %s style", (style) => {
  for (const seed of ["#009688", "#dfcde7", "#c62828", "#f2c500", "#1a1a1a"]) {
    for (const tertiarySeed of [undefined, "#eec06e", "#1e3a5f", "#2b2b2b"]) {
      for (const contrast of ["standard", "medium", "high"] as const) {
        const palette = seedToMaterialPalette(seed, contrast, {
          tertiarySeed,
          preservePrimaryChroma: true,
          style,
        });
        for (const [foreground, background] of [
          ["on-primary", "primary"],
          ["on-primary-container", "primary-container"],
          ["on-secondary-container", "secondary-container"],
          ["on-tertiary", "tertiary"],
          ["on-tertiary-container", "tertiary-container"],
          ["on-surface-variant", "surface-container-highest"],
        ]) {
          const text = lightAndDark(palette[`--md-sys-color-${foreground}`]);
          const fill = lightAndDark(palette[`--md-sys-color-${background}`]);
          for (const index of [0, 1] as const) {
            expect(
              Contrast.ratioOfTones(
                lstarFromArgb(argbFromHex(text[index])),
                lstarFromArgb(argbFromHex(fill[index])),
              ),
              `${seed} ${tertiarySeed} ${contrast} ${foreground}`,
            ).toBeGreaterThanOrEqual(4.5);
          }
        }
      }
    }
  }
});
