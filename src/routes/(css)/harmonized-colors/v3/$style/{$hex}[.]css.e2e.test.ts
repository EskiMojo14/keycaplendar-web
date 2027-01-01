import {
  argbFromHex,
  Blend,
  Hct,
  hexFromArgb,
  TonalPalette,
} from "@material/material-color-utilities";
import { parse } from "postcss";

import { extendedColorTokens } from "#/shared/lib/palette/extended-color";
import { seedToMaterialPalette } from "#/shared/lib/palette/image-palette";
import { schemeLightnessTokens } from "#/shared/lib/palette/lightness-tokens";
import { expect, test } from "#e2e/fixtures";

const hex = "7a3fd1";
const accent = "eec06e";
// Material red 500, harmonised with the palette's primary.
const red = hexFromArgb(Blend.harmonize(argbFromHex("#f44336"), argbFromHex(`#${hex}`)));
const property = "--md-extended-color-red-harmonized-styled-color-container";
const foreground = "--md-extended-color-red-harmonized-on-color-container";

const redPalette = TonalPalette.fromHct(Hct.fromInt(argbFromHex(red)));
const redTones = (light: number, dark: number) =>
  `light-dark(${hexFromArgb(redPalette.tone(light))}, ${hexFromArgb(redPalette.tone(dark))})`;
// The strong tones in docs/keyset-status-colours.md.
const cancelledChartColors = {
  standard: redTones(35, 50),
  medium: redTones(30, 60),
  high: redTones(20, 65),
};

function expectedValue(contrast: "standard" | "medium" | "high", name: string) {
  const value =
    name === property
      ? seedToMaterialPalette(red, contrast)["--md-sys-color-primary-container"]
      : extendedColorTokens(red, contrast).onColorContainer;
  const [light, dark] = value?.match(/#[0-9a-f]{6}/g) ?? [];
  if (!value || !light || !dark) throw new Error(`Missing expected ${name}`);
  return { value, flags: schemeLightnessTokens(name, argbFromHex(light), argbFromHex(dark)) };
}

test("serves immutable harmonised colours for canonical hex values only", async ({ request }) => {
  const response = await request.get(`/harmonized-colors/v3/tonal/${hex}.css`);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "content-type": "text/css; charset=utf-8",
    "cache-control": "public, max-age=31536000, immutable",
    "netlify-cdn-cache-control": "public, durable, s-maxage=31536000, immutable",
    "netlify-cache-id": "harmonized-colors-v3",
    "x-content-type-options": "nosniff",
  });
  const rules = parse(await response.text()).nodes.filter((node) => node.type === "rule");
  expect(rules).toHaveLength(3);
  for (const [rule, contrast] of [
    [rules[0], "standard"],
    [rules[1], "medium"],
    [rules[2], "high"],
  ] as const) {
    if (!rule) throw new Error(`Missing ${contrast} rule`);
    const declarations = new Map(
      rule.nodes.filter((node) => node.type === "decl").map((node) => [node.prop, node.value]),
    );
    const token = expectedValue(contrast, property);
    expect(declarations.get(property)).toBe(token.value);
    for (const [flag, value] of Object.entries(token.flags)) {
      expect(declarations.get(flag)).toBe(value);
    }
    expect(declarations.get("--md-sys-color-chart-status-canceled")).toBe(
      cancelledChartColors[contrast],
    );
  }

  for (const invalid of ["7A3FD1", "7a3fd", "7a3fd12", "zzzzzz"]) {
    const missing = await request.get(`/harmonized-colors/v3/tonal/${invalid}.css`);
    expect(missing.status()).toBe(404);
  }
});

test("applies to palettes with the primary, with or without an accent", async ({ page }) => {
  await page.goto("/");
  const resolved = await page.evaluate(
    async ({ seed, tertiary, colorProperty, foregroundProperty }) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `/harmonized-colors/v3/tonal/${seed}.css`;
      const loaded = Promise.withResolvers();
      link.addEventListener("load", loaded.resolve, { once: true });
      link.addEventListener("error", loaded.reject, { once: true });
      document.head.append(link);
      await loaded.promise;
      return [seed, `${seed}.${tertiary}`, "000000"].map((palette) => {
        const wrapper = document.createElement("div");
        wrapper.dataset.contrast = "high";
        const element = document.createElement("div");
        element.dataset.palette = palette;
        wrapper.append(element);
        document.body.append(wrapper);
        const styles = getComputedStyle(element);
        const result = {
          color: styles.getPropertyValue(colorProperty).trim(),
          flag: styles.getPropertyValue(`${foregroundProperty}-is-light-in-light`).trim(),
        };
        wrapper.remove();
        return result;
      });
    },
    { seed: hex, tertiary: accent, colorProperty: property, foregroundProperty: foreground },
  );
  const expected = expectedValue("high", property).value;
  expect(resolved[0]?.color).toBe(expected);
  expect(resolved[1]?.color).toBe(expected);
  // Another palette keeps the inherited harmonised colours.
  expect(resolved[2]?.color).not.toBe(expected);
  const flag = expectedValue("high", foreground).flags[`${foreground}-is-light-in-light`];
  expect(resolved[0]?.flag).toBe(flag);
  expect(resolved[1]?.flag).toBe(flag);
});

test("serves decorative colours in each style, and keeps the others the same", async ({
  request,
}) => {
  const valueIn = async (style: string, name: string) => {
    const response = await request.get(`/harmonized-colors/v3/${style}/${hex}.css`);
    expect(response.status(), style).toBe(200);
    const [rule] = parse(await response.text()).nodes.filter((node) => node.type === "rule");
    const declaration = rule?.nodes.find((node) => node.type === "decl" && node.prop === name);
    return declaration?.type === "decl" ? declaration.value : undefined;
  };
  const fixed = "--md-extended-color-red-harmonized-color-container";
  for (const style of ["neutral", "vibrant", "expressive"] as const) {
    expect(await valueIn(style, property)).toBe(
      seedToMaterialPalette(red, "standard", { style })["--md-sys-color-primary-container"],
    );
    expect(await valueIn(style, fixed)).toBe(extendedColorTokens(red).colorContainer);
  }
  const unknown = await request.get(`/harmonized-colors/v3/monochrome/${hex}.css`);
  expect(unknown.status()).toBe(404);
});
