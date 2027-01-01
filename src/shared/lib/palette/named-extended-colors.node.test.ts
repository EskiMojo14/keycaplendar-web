import { argbFromHex, Hct } from "@material/material-color-utilities";
import { parse } from "postcss";
import { expect, test } from "vite-plus/test";

import { extendedColorSeed, extendedColorSeeds } from "#/shared/constants/colors";

import { extendedColorTokens } from "./extended-color";
import { hexToHarmonizedColorStylesheet } from "./harmonized-color-stylesheet";
import { seedToMaterialPalette } from "./image-palette";
import { namedExtendedColorTokens } from "./named-extended-colors";

const valueOf = (tokens: ReturnType<typeof namedExtendedColorTokens>, property: string) =>
  tokens.find((token) => token.property === property)?.value;

const hueOf = (value: string | undefined) => {
  const [light] = value?.match(/#[0-9a-f]{6}/g) ?? [];
  if (!light) throw new Error(`Missing light colour in ${value}`);
  return Hct.fromInt(argbFromHex(light)).hue;
};

const hueDistance = (a: number, b: number) => 180 - Math.abs(Math.abs(a - b) - 180);

test("emits styled variants of every named colour only when harmonised", () => {
  const seed = extendedColorSeed("red");
  const original = namedExtendedColorTokens({ contrast: "standard" });
  const harmonized = namedExtendedColorTokens({ contrast: "standard", harmonizeWith: seed });
  expect(original).toHaveLength(extendedColorSeeds().length * 4);
  expect(harmonized).toHaveLength(extendedColorSeeds().length * 8);
  expect(valueOf(original, "--md-extended-color-red-color-container")).toBe(
    extendedColorTokens(seed).colorContainer,
  );
  expect(valueOf(harmonized, "--md-extended-color-red-harmonized-styled-color-container")).toBe(
    seedToMaterialPalette(seed)["--md-sys-color-primary-container"],
  );
  expect(original[0]?.flags).toEqual({
    [`${original[0]?.property}-is-light-in-light`]: expect.stringMatching(/^[01]$/),
    [`${original[0]?.property}-is-light-in-dark`]: expect.stringMatching(/^[01]$/),
  });
});

test.each(["red", "green", "blue", "amber"])(
  "harmonises %s towards the source by at most 15 degrees",
  (color) => {
    const source = "#7a3fd1";
    const original = namedExtendedColorTokens({ contrast: "standard" });
    const harmonized = namedExtendedColorTokens({ contrast: "standard", harmonizeWith: source });
    const sourceHue = Hct.fromInt(argbFromHex(source)).hue;
    const originalHue = hueOf(valueOf(original, `--md-extended-color-${color}-color`));
    const harmonizedHue = hueOf(
      valueOf(harmonized, `--md-extended-color-${color}-harmonized-color`),
    );
    // Tone mapping can shift the rendered hue by a degree or two.
    expect(hueDistance(originalHue, harmonizedHue)).toBeLessThanOrEqual(17);
    expect(hueDistance(harmonizedHue, sourceHue)).toBeLessThan(hueDistance(originalHue, sourceHue));
    expect(
      valueOf(harmonized, `--md-extended-color-${color}-harmonized-styled-color`),
    ).toBeDefined();
  },
);

test("leaves a colour unchanged when harmonised with its own seed", () => {
  const seed = extendedColorSeed("red");
  const harmonized = namedExtendedColorTokens({ contrast: "high", harmonizeWith: seed });
  expect(valueOf(harmonized, "--md-extended-color-red-harmonized-color")).toBe(
    extendedColorTokens(seed, "high").color,
  );
});

test("scopes harmonised colours to palettes with the seed as their primary", () => {
  const css = hexToHarmonizedColorStylesheet("7a3fd1");
  const rules = parse(css).nodes.filter((node) => node.type === "rule");
  expect(rules[0]?.selector).toContain(`:is([data-palette="7a3fd1"],[data-palette^="7a3fd1."])`);
  expect(css).toContain("--md-extended-color-blue-grey-harmonized-on-color-container:");
  expect(css).toContain(
    "--md-extended-color-blue-grey-harmonized-on-color-container-is-light-in-dark:",
  );
  expect(css).not.toContain("--md-sys-color-primary:");
  for (const invalid of ["#7a3fd1", "7A3FD1", "7a3fd", "zzzzzz"]) {
    expect(() => hexToHarmonizedColorStylesheet(invalid)).toThrow(RangeError);
  }
});

test("only the styled variants follow the colour style, and grey stays grey", () => {
  const options = { contrast: "standard", harmonizeWith: "#009688" } as const;
  const tonal = namedExtendedColorTokens(options);
  const vibrant = namedExtendedColorTokens({ ...options, style: "vibrant" });
  const fixed = "--md-extended-color-red-harmonized-color-container";
  const styled = "--md-extended-color-red-harmonized-styled-color-container";
  expect(valueOf(vibrant, fixed)).toBe(valueOf(tonal, fixed));
  expect(valueOf(vibrant, styled)).not.toBe(valueOf(tonal, styled));
  for (const tokens of [tonal, vibrant]) {
    const grey = valueOf(tokens, "--md-extended-color-grey-harmonized-styled-color-container");
    for (const color of grey?.match(/#[0-9a-f]{6}/g) ?? []) {
      expect(Hct.fromInt(argbFromHex(color)).chroma).toBeLessThan(6);
    }
  }
});

test("scopes a style's harmonised colours to palettes in that style", () => {
  const css = hexToHarmonizedColorStylesheet("7a3fd1", { style: "vibrant" });
  expect(css).toContain('[data-palette^="7a3fd1."][data-palette$=".vibrant"]');
});
