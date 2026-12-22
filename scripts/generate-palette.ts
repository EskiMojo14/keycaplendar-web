import * as fs from "node:fs";
import * as path from "node:path";
import * as nodeUrl from "node:url";

import { argbFromRgb, hexFromArgb } from "@material/material-color-utilities";
import { parse } from "postcss";

import { lightnessProperty, schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";
import { materialPaletteRoles } from "#/shared/lib/palette/image-palette";
import { schemeLightnessTokens } from "#/shared/lib/palette/lightness-tokens";
import { namedExtendedColorTokens } from "#/shared/lib/palette/named-extended-colors";
import { code } from "#/utils";

import { writeFormatted } from "./write-formatted";

const themes = [
  { name: "standard", light: "light.css", dark: "dark.css" },
  { name: "medium", light: "light-mc.css", dark: "dark-mc.css" },
  { name: "high", light: "light-hc.css", dark: "dark-hc.css" },
] as const;

type ThemeFile = (typeof themes)[number]["light" | "dark"];
type ThemeExports = Record<ThemeFile, string>;

function readTokens(css: string, filename: string): Map<string, string> {
  const root = parse(css, { from: filename });
  const nodes = root.nodes.filter((node) => node.type !== "comment");
  if (nodes.length !== 1 || nodes[0]?.type !== "rule") {
    throw new Error(`${filename} must contain exactly one theme rule`);
  }

  const tokens = new Map<string, string>();
  for (const node of nodes[0].nodes) {
    if (node.type === "comment") continue;
    if (node.type !== "decl" || !node.prop.startsWith("--") || node.important || !node.value) {
      throw node.error("Expected a non-empty custom property without !important");
    }
    if (node.prop.startsWith("--md-extended-color-")) {
      throw node.error("Extended colours are generated from seeds, not Figma exports");
    }
    if (tokens.has(node.prop)) throw node.error(`Duplicate token ${node.prop}`);
    tokens.set(node.prop, node.value);
  }
  if (tokens.size === 0) throw new Error(`${filename} contains no theme tokens`);
  return tokens;
}

const rgbValuePattern = /^rgb\((\d+) (\d+) (\d+)\)$/;

function argbFromRgbValue(value: string, filename: string, key: string): number {
  const match = rgbValuePattern.exec(value);
  if (!match) throw new Error(`${filename} token ${key} must be an rgb(r g b) color`);
  const [, red, green, blue] = match.map(Number);
  return argbFromRgb(red ?? 0, green ?? 0, blue ?? 0);
}

/** The source colour that harmonised extended colours follow outside `[data-palette]`. */
function defaultHarmonizationSource(exports: ThemeExports): string {
  const primary = readTokens(exports["light.css"], "light.css").get("--md-sys-color-primary");
  if (!primary) throw new Error("light.css is missing token --md-sys-color-primary");
  return hexFromArgb(argbFromRgbValue(primary, "light.css", "--md-sys-color-primary"));
}

export function generatePalette(exports: ThemeExports): string {
  const defaultSource = defaultHarmonizationSource(exports);
  let reference: Map<string, string> | undefined;
  const sections = themes.map(({ name, light, dark }) => {
    const lightTokens = readTokens(exports[light], light);
    const darkTokens = readTokens(exports[dark], dark);
    const referenceTokens = (reference ??= lightTokens);

    for (const [filename, tokens] of [
      [light, lightTokens],
      [dark, darkTokens],
    ] as const) {
      const missing = [...referenceTokens.keys()].filter((key) => !tokens.has(key));
      const extra = [...tokens.keys()].filter((key) => !referenceTokens.has(key));
      if (missing.length || extra.length) {
        throw new Error(
          `${filename} has mismatched tokens${missing.length ? `; missing: ${missing.join(", ")}` : ""}${extra.length ? `; extra: ${extra.join(", ")}` : ""}`,
        );
      }
    }

    const declarations: Array<string> = [];
    const lightnessDeclarations: Array<string> = [];
    function addToken(property: string, value: string, lightArgb: number, darkArgb: number) {
      declarations.push(code.css`${property}: ${value};`);
      const flags = schemeLightnessTokens(property, lightArgb, darkArgb);
      for (const [flag, flagValue] of Object.entries(flags)) {
        lightnessDeclarations.push(code.css`${flag}: ${flagValue};`);
      }
    }

    for (const [key, lightValue] of lightTokens) {
      const darkValue = darkTokens.get(key);
      if (darkValue === undefined) throw new Error(`${dark} is missing token ${key}`);
      addToken(
        key,
        `light-dark(${lightValue}, ${darkValue})`,
        argbFromRgbValue(lightValue, light, key),
        argbFromRgbValue(darkValue, dark, key),
      );
    }

    for (const harmonizeWith of [undefined, defaultSource]) {
      for (const { property, value, flags } of namedExtendedColorTokens({
        contrast: name,
        harmonizeWith,
      })) {
        declarations.push(code.css`${property}: ${value};`);
        for (const [flag, flagValue] of Object.entries(flags)) {
          lightnessDeclarations.push(code.css`${flag}: ${flagValue};`);
        }
      }
    }
    return code.css`
      %${name} {
        ${declarations.join("\n")}

        ${lightnessDeclarations.join("\n")}
      }
    `;
  });

  // Palette stylesheets redeclare these roles, so their aliases must resolve in each palette scope.
  const paletteProperties = [
    ...materialPaletteRoles().map(({ property }) => property),
    ...namedExtendedColorTokens({ contrast: "standard", harmonizeWith: defaultSource }).map(
      ({ property }) => property,
    ),
  ];
  const aliases = paletteProperties.map(
    (property) => code.css`${lightnessProperty(property)}: ${schemeLightnessValue(property)};`,
  );
  sections.push(code.css`
    [data-palette] {
      ${aliases.join("\n")}
    }
  `);
  return (
    code.css`
    /* Generated by vp run generate-palette. Do not edit directly. */

    ${sections.join("\n\n")}
  ` + "\n"
  );
}

if (
  process.argv[1] &&
  import.meta.url === nodeUrl.pathToFileURL(path.resolve(process.argv[1])).href
) {
  const stylesDir = new URL("../src/shared/styles/", import.meta.url);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const files = Object.fromEntries(
    themes.flatMap(({ light, dark }) =>
      [light, dark].map((filename) => [
        filename,
        fs.readFileSync(new URL(`exports/${filename}`, stylesDir), "utf8"),
      ]),
    ),
  ) as ThemeExports;
  const output = new URL("palette.gen.css", stylesDir);
  await writeFormatted(output, generatePalette(files));
}
