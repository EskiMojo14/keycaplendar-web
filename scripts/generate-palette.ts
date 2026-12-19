import * as fs from "node:fs";
import * as path from "node:path";
import * as nodeUrl from "node:url";

import { argbFromHex, argbFromRgb } from "@material/material-color-utilities";
import colors from "material-colors/dist/colors.json";
import { parse } from "postcss";

import { customExtendedColorSeeds } from "#/shared/constants/colors";
import { extendedColorTokens } from "#/shared/lib/palette/extended-color";
import { lightnessProperty, schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";
import { materialPaletteRoles, seedToMaterialPalette } from "#/shared/lib/palette/image-palette";
import { schemeLightnessTokens } from "#/shared/lib/palette/lightness-tokens";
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
const colorSeeds = [
  ...Object.entries(colors).flatMap(([name, shades]) =>
    typeof shades === "object" && "500" in shades
      ? [[name, shades[500].toLowerCase()] as const]
      : [],
  ),
  ...Object.entries(customExtendedColorSeeds),
];

function argbFromRgbValue(value: string, filename: string, key: string): number {
  const match = rgbValuePattern.exec(value);
  if (!match) throw new Error(`${filename} token ${key} must be an rgb(r g b) color`);
  const [, red, green, blue] = match.map(Number);
  return argbFromRgb(red ?? 0, green ?? 0, blue ?? 0);
}

export function generatePalette(exports: ThemeExports): string {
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

    for (const [color, seed] of colorSeeds) {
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
        for (const [variant, variantValue] of [
          ["", value],
          ["-tonal", tonalValue],
        ] as const) {
          const property = `--md-extended-color-${color}${variant}-${role}`;
          if (!variantValue) throw new Error(`Missing value for ${property}`);
          const [lightHex, darkHex] = variantValue.match(/#[0-9a-f]{6}/g) ?? [];
          if (!lightHex || !darkHex) throw new Error(`Missing light/dark colours for ${property}`);
          addToken(property, variantValue, argbFromHex(lightHex), argbFromHex(darkHex));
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

  const aliases = materialPaletteRoles().map(
    ({ property }) => code.css`${lightnessProperty(property)}: ${schemeLightnessValue(property)};`,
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
