import * as fs from "node:fs";
import * as fsPromises from "node:fs/promises";
import * as os from "node:os";
import * as nodePath from "node:path";
import * as nodeUrl from "node:url";

import { argbFromHex } from "@material/material-color-utilities";
import colors from "material-colors/dist/colors.json";
import postcss, { parse } from "postcss";
import { expect, test } from "vite-plus/test";

import { extendedColorTokens } from "#/shared/lib/palette/extended-color";
import { schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";
import { seedToMaterialPalette } from "#/shared/lib/palette/image-palette";
import { schemeLightnessTokens } from "#/shared/lib/palette/lightness-tokens";
import { namedExtendedColorTokens } from "#/shared/lib/palette/named-extended-colors";
import { code } from "#/utils";

import { cssConfig } from "../config/css.config";
import { generatePalette } from "./generate-palette";
import { writeFormatted } from "./write-formatted";

const stylesDir = new URL("../src/shared/styles/", import.meta.url);
const readExport = (name: string) => fs.readFileSync(new URL(`exports/${name}`, stylesDir), "utf8");

const exports = {
  "light.css": readExport("light.css"),
  "dark.css": readExport("dark.css"),
  "light-mc.css": readExport("light-mc.css"),
  "dark-mc.css": readExport("dark-mc.css"),
  "light-hc.css": readExport("light-hc.css"),
  "dark-hc.css": readExport("dark-hc.css"),
};

test("generates system and extended colours for each scheme", async () => {
  const generated = generatePalette(exports);
  await using tempDir = await fsPromises.mkdtempDisposable(nodePath.join(os.tmpdir(), "palette-"));
  const output = nodeUrl.pathToFileURL(nodePath.join(tempDir.path, "palette.gen.css"));
  await writeFormatted(output, generated);
  expect(fs.readFileSync(new URL("palette.gen.css", stylesDir), "utf8")).toBe(
    await fsPromises.readFile(output, "utf8"),
  );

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

    let extendedCount = 0;
    for (const [color, shades] of Object.entries({
      ...colors,
      beige: { 500: "#d6c3a3" },
    })) {
      if (typeof shades !== "object" || !("500" in shades)) continue;
      const seed = shades[500].toLowerCase();
      const tokens = extendedColorTokens(seed, name);
      const tonal = seedToMaterialPalette(seed, name);
      for (const [role, value, tonalValue] of [
        ["color", tokens.color, tonal["--md-sys-color-primary"]],
        ["on-color", tokens.onColor, tonal["--md-sys-color-on-primary"]],
        ["color-container", tokens.colorContainer, tonal["--md-sys-color-primary-container"]],
        [
          "on-color-container",
          tokens.onColorContainer,
          tonal["--md-sys-color-on-primary-container"],
        ],
      ] as const) {
        for (const [variant, expectedValue] of [
          ["", value],
          ["-tonal", tonalValue],
        ] as const) {
          const property = `--md-extended-color-${color}${variant}-${role}`;
          expect(actual.get(property)).toBe(expectedValue);
          const [lightHex, darkHex] = expectedValue?.match(/#[0-9a-f]{6}/g) ?? [];
          if (!lightHex || !darkHex) throw new Error(`Missing colours for ${property}`);
          const flags = schemeLightnessTokens(
            property,
            argbFromHex(lightHex),
            argbFromHex(darkHex),
          );
          for (const [flag, expected] of Object.entries(flags)) {
            expect(actual.get(flag)).toBe(expected);
          }
          extendedCount++;
        }
      }
    }
    // Outside a palette scope, the harmonised family follows the default theme's primary.
    for (const { property, value, flags } of namedExtendedColorTokens({
      contrast: name,
      harmonizeWith: "#006a60",
    })) {
      expect(property).toContain("-harmonized-");
      expect(actual.get(property)).toBe(value);
      for (const [flag, expected] of Object.entries(flags)) {
        expect(actual.get(flag)).toBe(expected);
      }
      extendedCount++;
    }
    // Each family has a lightness flag for each color scheme.
    expect(actual.size).toBe((count + extendedCount) * 3);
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

test("keeps tonal colours matching the original Figma exports while preserving grey's chroma", () => {
  const generated = fs.readFileSync(new URL("palette.gen.css", stylesDir), "utf8");
  const root = parse(generated);
  const values = new Map<string, string>();
  root.walkRules("%standard", (rule) => {
    rule.walkDecls((decl) => {
      values.set(decl.prop, decl.value);
    });
  });
  expect(values.get("--md-extended-color-grey-color")).toBe("light-dark(#5e5e5f, #c7c6c6)");
  expect(values.get("--md-extended-color-grey-tonal-color")).toBe("light-dark(#006874, #82d3e0)");
  expect(values.get("--md-extended-color-red-tonal-color")).toBe("light-dark(#904a42, #ffb4a9)");
  expect(values.get("--md-extended-color-beige-color")).toBe("light-dark(#6b5d42, #d7c4a4)");
});

test("rejects mismatched and duplicate tokens", () => {
  expect(() =>
    generatePalette({
      ...exports,
      "dark.css": code.css`.dark { --different: red; }`,
    }),
  ).toThrow(/dark\.css has mismatched tokens/);

  expect(() =>
    generatePalette({
      ...exports,
      "light.css": code.css`.light { --color: red; --color: blue; }`,
    }),
  ).toThrow(/Duplicate token --color/);

  expect(() =>
    generatePalette({
      ...exports,
      "light.css": exports["light.css"].replace(
        code.css`.light {`,
        code.css`.light { --md-extended-color-red-color: rgb(0 0 0);`,
      ),
    }),
  ).toThrow(/Extended colours are generated from seeds/);
});

test("generated placeholders work with the configured PostCSS extend plugin", async () => {
  const result = await postcss.default(cssConfig.postcss.plugins).process(
    code.css`
      ${generatePalette(exports)}
      .theme { @extend %standard; }
    `,
    { from: undefined },
  );
  expect(result.css).toContain(
    code.css`--md-sys-color-primary: light-dark(rgb(0 106 96), rgb(130 213 200))`,
  );
  expect(result.css).not.toContain("%standard");
});

test("resolves harmonised lightness aliases in each palette scope", () => {
  const root = parse(generatePalette(exports));
  const aliases = new Map<string, string>();
  root.walkRules("[data-palette]", (rule) => {
    rule.walkDecls((decl) => {
      aliases.set(decl.prop, decl.value);
    });
  });
  const property = "--md-extended-color-red-harmonized-tonal-on-color-container";
  expect(aliases.get(`${property}-is-light`)).toBe(schemeLightnessValue(property));
  expect(aliases.has("--md-extended-color-red-on-color-container-is-light")).toBe(false);
});
