import { parse } from "postcss";

import { extendedColorTokens } from "#/shared/lib/palette/extended-color";
import { createTest, expect } from "#e2e/fixtures";

const test = createTest({});
const hex = "f44336";

test("serves scoped extended colours at each contrast for canonical hex values", async ({
  request,
}) => {
  const response = await request.get(`/extended-colors/v1/${hex}.css`);
  expect(response.status()).toBe(200);
  expect(response.headers()).toMatchObject({
    "content-type": "text/css; charset=utf-8",
    "cache-control": "public, max-age=31536000, immutable",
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
  }
  const media = root.nodes.find((node) => node.type === "atrule");
  expect(media?.toString()).toContain("(prefers-contrast:more)");
  expect(media?.toString()).toContain(extendedColorTokens(`#${hex}`, "high").color);

  for (const invalid of ["F44336", "f4433", "f443368", "zzzzzz"]) {
    const missing = await request.get(`/extended-colors/v1/${invalid}.css`);
    expect(missing.status(), invalid).toBe(404);
  }
});
