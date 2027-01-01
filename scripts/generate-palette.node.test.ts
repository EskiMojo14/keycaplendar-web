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
import { schemeLightnessTokens } from "#/shared/lib/palette/lightness-tokens";
import { namedExtendedColorTokens } from "#/shared/lib/palette/named-extended-colors";
import { statusChartColorTokens } from "#/shared/lib/palette/status-chart-colors";
import { code } from "#/utils";

import { cssConfig } from "../config/css.config";
import { generatePalette, generatePresetColors } from "./generate-palette";
import { writeFormatted } from "./write-formatted";

const stylesDir = new URL("../src/shared/styles/", import.meta.url);
const presetColorsFile = new URL(
  "../src/shared/components/color-picker/preset-colors.gen.css",
  import.meta.url,
);

/** Formats generated CSS as the script does, to compare it with the committed file. */
async function formatted(css: string) {
  await using tempDir = await fsPromises.mkdtempDisposable(nodePath.join(os.tmpdir(), "palette-"));
  const output = nodeUrl.pathToFileURL(nodePath.join(tempDir.path, "generated.gen.css"));
  await writeFormatted(output, css);
  return await fsPromises.readFile(output, "utf8");
}

test("generates system and harmonised colours for each scheme", async () => {
  const generated = generatePalette();
  expect(fs.readFileSync(new URL("palette.gen.css", stylesDir), "utf8")).toBe(
    await formatted(generated),
  );

  const root = parse(generated);
  for (const name of ["standard", "medium", "high"] as const) {
    const actual = new Map<string, string>();
    root.walkRules(`%${name}`, (rule) => {
      rule.walkDecls((decl) => {
        actual.set(decl.prop, decl.value);
      });
    });
    const count = [...actual.keys()].filter((property) =>
      /^--md-sys-color-(?!.*-is-light)/.test(property),
    ).length;
    expect(count).toBeGreaterThan(0);

    let extendedCount = 0;
    // Outside a palette scope, the harmonised family follows the default theme's primary.
    for (const { property, value, flags } of namedExtendedColorTokens({
      contrast: name,
      harmonizeWith: "#006b61",
    })) {
      expect(property).toContain("-harmonized-");
      expect(actual.get(property)).toBe(value);
      for (const [flag, expected] of Object.entries(flags)) {
        expect(actual.get(flag)).toBe(expected);
      }
      extendedCount++;
    }
    for (const { property, value, flags } of statusChartColorTokens({
      contrast: name,
      harmonizeWith: "#006b61",
    })) {
      expect(actual.get(property)).toBe(value);
      for (const [flag, expected] of Object.entries(flags)) {
        expect(actual.get(flag)).toBe(expected);
      }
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
  // Container roles swap lightness at higher contrast, so the flags must follow each contrast.
  expect(flags("standard").get("--md-sys-color-on-primary-container-is-light-in-light")).toBe("0");
  expect(flags("standard").get("--md-sys-color-on-primary-container-is-light-in-dark")).toBe("1");
  expect(flags("high").get("--md-sys-color-on-primary-container-is-light-in-light")).toBe("1");
  expect(flags("high").get("--md-sys-color-on-primary-container-is-light-in-dark")).toBe("0");
});

test("generates the colour picker's preset colours at every contrast", async () => {
  const generated = generatePresetColors();
  expect(fs.readFileSync(presetColorsFile, "utf8")).toBe(await formatted(generated));

  const root = parse(generated);
  for (const [selector, name] of [
    ['[data-preset-colors],[data-contrast="standard"] [data-preset-colors]', "standard"],
    ['[data-contrast="medium"] [data-preset-colors]', "medium"],
    ['[data-contrast="high"] [data-preset-colors]', "high"],
  ] as const) {
    const actual = new Map<string, string>();
    root.walkRules((rule) => {
      if (rule.selector !== selector) return;
      rule.walkDecls((decl) => {
        actual.set(decl.prop, decl.value);
      });
    });
    let count = 0;
    for (const [color, shades] of Object.entries({
      ...colors,
      beige: { 500: "#d6c3a3" },
    })) {
      if (typeof shades !== "object" || !("500" in shades)) continue;
      const seed = shades[500].toLowerCase();
      const tokens = extendedColorTokens(seed, name);
      for (const [role, expectedValue] of [
        ["color", tokens.color],
        ["on-color", tokens.onColor],
        ["color-container", tokens.colorContainer],
        ["on-color-container", tokens.onColorContainer],
      ] as const) {
        const property = `--md-extended-color-${color}-${role}`;
        expect(actual.get(property)).toBe(expectedValue);
        const [lightHex, darkHex] = expectedValue.match(/#[0-9a-f]{6}/g) ?? [];
        if (!lightHex || !darkHex) throw new Error(`Missing colours for ${property}`);
        const flags = schemeLightnessTokens(property, argbFromHex(lightHex), argbFromHex(darkHex));
        for (const [flag, expected] of Object.entries(flags)) {
          expect(actual.get(flag)).toBe(expected);
        }
        count++;
      }
    }
    // Each role has a lightness flag for each colour scheme.
    expect(actual.size).toBe(count * 3);
  }
});

test("harmonised styled colours use a fixed chroma, except for grey", () => {
  const values = new Map<string, string>();
  for (const css of [generatePresetColors(), generatePalette()]) {
    parse(css).walkRules(/%standard|="standard"/, (rule) => {
      rule.walkDecls((decl) => {
        values.set(decl.prop, decl.value);
      });
    });
  }
  expect(values.get("--md-extended-color-grey-color")).toBe("light-dark(#5e5e5f, #c7c6c6)");
  expect(values.get("--md-extended-color-beige-color")).toBe("light-dark(#6b5d42, #d7c4a4)");
  expect(values.get("--md-extended-color-grey-harmonized-styled-color")).toBe(
    "light-dark(#5e5f5f, #c7c6c6)",
  );
  expect(values.get("--md-extended-color-red-harmonized-styled-color")).toBe(
    "light-dark(#8f4d31, #ffb597)",
  );
});

test("gives the default tertiary the same chroma as the primary", () => {
  const values = new Map<string, string>();
  parse(generatePalette()).walkRules("%standard", (rule) => {
    rule.walkDecls((decl) => {
      values.set(decl.prop, decl.value);
    });
  });
  expect(values.get("--md-sys-color-primary")).toBe("light-dark(#006b61, #82d5c8)");
  expect(values.get("--md-sys-color-tertiary")).toBe("light-dark(#904c37, #ffb9a3)");
});

test("generated placeholders work with the configured PostCSS extend plugin", async () => {
  const result = await postcss.default(cssConfig.postcss.plugins).process(
    code.css`
      ${generatePalette()}
      .theme { @extend %standard; }
    `,
    { from: undefined },
  );
  expect(result.css).toContain(code.css`--md-sys-color-primary: light-dark(#006b61, #82d5c8)`);
  expect(result.css).not.toContain("%standard");
});

test("resolves harmonised lightness aliases in each palette scope", () => {
  const root = parse(generatePalette());
  const aliases = new Map<string, string>();
  root.walkRules("[data-palette]", (rule) => {
    rule.walkDecls((decl) => {
      aliases.set(decl.prop, decl.value);
    });
  });
  const property = "--md-extended-color-red-harmonized-styled-on-color-container";
  expect(aliases.get(`${property}-is-light`)).toBe(schemeLightnessValue(property));
  expect(aliases.has("--md-extended-color-red-on-color-container-is-light")).toBe(false);
});
