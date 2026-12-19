import { argbFromHex } from "@material/material-color-utilities";
import { parse } from "postcss";

import { extendedColorTokens } from "#/shared/lib/palette/extended-color";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";
import { seedToMaterialPalette } from "#/shared/lib/palette/image-palette";
import { schemeLightnessTokens } from "#/shared/lib/palette/lightness-tokens";
import { expect, test } from "#e2e/fixtures";

const hex = "f44336";

test("serves scoped extended colours at each contrast for canonical hex values", async ({
  request,
}) => {
  const response = await request.get(`/extended-colors/v1/${hex}.css`);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "content-type": "text/css; charset=utf-8",
    "cache-control": "public, max-age=31536000, immutable",
    "netlify-cdn-cache-control": "public, durable, s-maxage=31536000, immutable",
    "netlify-cache-id": "extended-colors-v1",
    "x-content-type-options": "nosniff",
  });
  const css = await response.text();
  const root = parse(css);
  const rules = root.nodes.filter((node) => node.type === "rule");
  expect(rules).toHaveLength(3);

  for (const [rule, contrast] of [
    [rules[0], "standard"],
    [rules[1], "medium"],
    [rules[2], "high"],
  ] as const) {
    if (!rule) throw new Error(`Missing ${contrast} colour rule`);
    expect(rule.selector).toContain(`[data-extended-color="${hex}"]`);
    const declarations = new Map(
      rule.nodes.filter((node) => node.type === "decl").map((node) => [node.prop, node.value]),
    );
    const tokens = extendedColorTokens(`#${hex}`, contrast);
    expect(declarations.get("--md-extended-color-color")).toBe(tokens.color);
    expect(declarations.get("--md-extended-color-on-color")).toBe(tokens.onColor);
    expect(declarations.get("--md-extended-color-color-container")).toBe(tokens.colorContainer);
    expect(declarations.get("--md-extended-color-on-color-container")).toBe(
      tokens.onColorContainer,
    );
    expect(declarations.get("--md-extended-color-on-color-is-light")).toContain(
      "--md-sys-color-scheme-is-dark",
    );
    const palette = seedToMaterialPalette(`#${hex}`, contrast);
    for (const [role, paletteRole] of [
      ["color", "primary"],
      ["on-color", "on-primary"],
      ["color-container", "primary-container"],
      ["on-color-container", "on-primary-container"],
    ] as const) {
      const property = `--md-extended-color-tonal-${role}`;
      const expected = palette[`--md-sys-color-${paletteRole}`];
      if (!expected) throw new Error(`Missing tonal value for ${property}`);
      expect(declarations.get(property)).toBe(expected);
      const [light, dark] = expected.match(/#[0-9a-f]{6}/g) ?? [];
      if (!light || !dark) throw new Error(`Missing light/dark colours for ${property}`);
      const flags = schemeLightnessTokens(property, argbFromHex(light), argbFromHex(dark));
      for (const [name, flag] of Object.entries(flags)) {
        expect(declarations.get(name)).toBe(flag);
      }
      expect(declarations.get(`${property}-is-light`)).toBe(schemeLightnessValue(property));
    }
  }
  const media = root.nodes.find((node) => node.type === "atrule");
  expect(media?.toString()).toContain("(prefers-contrast:more)");
  expect(media?.toString()).toContain(extendedColorTokens(`#${hex}`, "high").color);
  const highTonal = seedToMaterialPalette(`#${hex}`, "high")["--md-sys-color-primary"];
  expect(media?.toString()).toContain(`--md-extended-color-tonal-color:${highTonal}`);

  for (const invalid of ["F44336", "f4433", "f443368", "zzzzzz"]) {
    const missing = await request.get(`/extended-colors/v1/${invalid}.css`);
    expect(missing.status(), invalid).toBe(404);
  }
});

test("serves tonal and chroma-preserving roles for black and white", async ({ request }) => {
  for (const neutralHex of ["000000", "ffffff"]) {
    const response = await request.get(`/extended-colors/v1/${neutralHex}.css`);
    expect(response.status()).toBe(200);
    const css = await response.text();
    expect(css).toContain(extendedColorTokens(`#${neutralHex}`).color);
    const tonal = seedToMaterialPalette(`#${neutralHex}`)["--md-sys-color-primary"];
    if (!tonal) throw new Error(`Missing tonal colour for ${neutralHex}`);
    expect(css).toContain(tonal);
    expect(css).toContain("--md-extended-color-tonal-color:");
  }
});
