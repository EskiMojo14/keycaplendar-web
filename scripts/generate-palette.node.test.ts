import { readFileSync } from "node:fs";

import postcss, { parse } from "postcss";
import { expect, test } from "vite-plus/test";

import { cssConfig } from "../config/css.config.ts";
import { generatePalette } from "./generate-palette.ts";

const stylesDir = new URL("../src/shared/styles/", import.meta.url);
const readExport = (name: string) => readFileSync(new URL(`exports/${name}`, stylesDir), "utf8");

const exports = {
  "light.css": readExport("light.css"),
  "dark.css": readExport("dark.css"),
  "light-mc.css": readExport("light-mc.css"),
  "dark-mc.css": readExport("dark-mc.css"),
  "light-hc.css": readExport("light-hc.css"),
  "dark-hc.css": readExport("dark-hc.css"),
};

test("generates every token from the six exports in the matching placeholder", () => {
  const generated = generatePalette(exports);
  expect(readFileSync(new URL("palette.gen.css", stylesDir), "utf8")).toBe(generated);

  const root = parse(generated);
  for (const [name, lightFile, darkFile] of [
    ["standard", "light.css", "dark.css"],
    ["medium", "light-mc.css", "dark-mc.css"],
    ["high", "light-hc.css", "dark-hc.css"],
  ] as const) {
    const light = parse(exports[lightFile]);
    const dark = parse(exports[darkFile]);
    const darkValues = new Map<string, string>();
    dark.walkDecls((decl) => {
      darkValues.set(decl.prop, decl.value);
    });
    const actual = new Map<string, string>();
    root.walkRules(`%${name}`, (rule) => {
      rule.walkDecls((decl) => {
        actual.set(decl.prop, decl.value);
      });
    });
    let count = 0;
    light.walkDecls((decl) => {
      expect(actual.get(decl.prop)).toBe(`light-dark(${decl.value}, ${darkValues.get(decl.prop)})`);
      count++;
    });
    expect(count).toBeGreaterThan(0);
    // Each token also gets a lightness flag per color scheme.
    expect(actual.size).toBe(count * 3);
  }

  const flags = (name: string) => {
    const values = new Map<string, string>();
    root.walkRules(`%${name}`, (rule) => {
      rule.walkDecls(/-is-light-in-/, (decl) => {
        values.set(decl.prop, decl.value);
      });
    });
    return values;
  };
  // Container roles swap lightness at higher contrast, so the flags must follow the export.
  expect(flags("standard").get("--md-sys-color-on-primary-container-is-light-in-light")).toBe("0");
  expect(flags("standard").get("--md-sys-color-on-primary-container-is-light-in-dark")).toBe("1");
  expect(flags("high").get("--md-sys-color-on-primary-container-is-light-in-light")).toBe("1");
  expect(flags("high").get("--md-sys-color-on-primary-container-is-light-in-dark")).toBe("0");
});

test("rejects mismatched and duplicate tokens", () => {
  expect(() =>
    generatePalette({
      ...exports,
      "dark.css": ".dark { --different: red; }",
    }),
  ).toThrow(/dark\.css has mismatched tokens/);

  expect(() =>
    generatePalette({
      ...exports,
      "light.css": ".light { --color: red; --color: blue; }",
    }),
  ).toThrow(/Duplicate token --color/);
});

test("generated placeholders work with the configured PostCSS extend plugin", async () => {
  const result = await postcss
    .default(cssConfig.postcss.plugins)
    .process(`${generatePalette(exports)}\n.theme { @extend %standard; }`, { from: undefined });
  expect(result.css).toContain(
    "--md-sys-color-primary: light-dark(rgb(0 106 96), rgb(130 213 200))",
  );
  expect(result.css).not.toContain("%standard");
});
