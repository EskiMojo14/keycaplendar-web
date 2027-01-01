import { argbFromHex } from "@material/material-color-utilities";
import { parse } from "postcss";

import { extendedColorTokens } from "#/shared/lib/palette/extended-color";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";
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
    for (const [role, expected] of [
      ["color", tokens.color],
      ["on-color", tokens.onColor],
      ["color-container", tokens.colorContainer],
      ["on-color-container", tokens.onColorContainer],
    ] as const) {
      const property = `--md-extended-color-${role}`;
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

  for (const invalid of ["F44336", "f4433", "f443368", "zzzzzz"]) {
    const missing = await request.get(`/extended-colors/v1/${invalid}.css`);
    expect(missing.status(), invalid).toBe(404);
  }
});

test("serves chroma-preserving roles for black and white", async ({ request }) => {
  for (const neutralHex of ["000000", "ffffff"]) {
    const response = await request.get(`/extended-colors/v1/${neutralHex}.css`);
    expect(response.status()).toBe(200);
    const css = await response.text();
    expect(css).toContain(extendedColorTokens(`#${neutralHex}`).color);
  }
});
