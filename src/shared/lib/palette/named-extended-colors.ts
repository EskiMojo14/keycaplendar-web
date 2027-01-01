import { argbFromHex, Blend, hexFromArgb } from "@material/material-color-utilities";

import { extendedColorSeeds } from "#/shared/constants/colors";

import { extendedColorTokens } from "./extended-color";
import type { ExtendedColorTokens } from "./extended-color";
import { seedToMaterialRoles } from "./image-palette";
import type { MaterialPalettes } from "./image-palette";
import { schemeLightnessTokens } from "./lightness-tokens";

export interface NamedExtendedColorToken {
  property: string;
  value: string;
  /** Per-scheme lightness flags for foreground grade. */
  flags: Record<string, "0" | "1">;
}

export interface NamedExtendedColorOptions {
  contrast: keyof MaterialPalettes;
  /**
   * Harmonise each seed's hue towards this source colour, in lowercase `#rrggbb` format, and
   * name the roles `--md-extended-color-<name>-harmonized-…`.
   */
  harmonizeWith?: string;
}

const roles = [
  ["color", "color", "--md-sys-color-primary"],
  ["on-color", "onColor", "--md-sys-color-on-primary"],
  ["color-container", "colorContainer", "--md-sys-color-primary-container"],
  ["on-color-container", "onColorContainer", "--md-sys-color-on-primary-container"],
] as const satisfies ReadonlyArray<readonly [string, keyof ExtendedColorTokens, string]>;

const tonalProperties = new Set<string>(roles.map(([, , property]) => property));

const hexColorPattern = /#[0-9a-f]{6}/g;

function harmonize(seed: string, source: string): string {
  return hexFromArgb(Blend.harmonize(argbFromHex(seed), argbFromHex(source)));
}

/**
 * The roles of every named extended colour. Without `harmonizeWith`, each seed keeps its own hue
 * and chroma, to represent a real colour. Harmonised colours also have Tonal Spot variants.
 */
export function namedExtendedColorTokens({
  contrast,
  harmonizeWith,
}: NamedExtendedColorOptions): Array<NamedExtendedColorToken> {
  const family = harmonizeWith === undefined ? "" : "-harmonized";
  const tokens: Array<NamedExtendedColorToken> = [];
  for (const [color, colorSeed] of extendedColorSeeds()) {
    const seed = harmonizeWith === undefined ? colorSeed : harmonize(colorSeed, harmonizeWith);
    const original = extendedColorTokens(seed, contrast);
    const tonal =
      harmonizeWith === undefined
        ? undefined
        : seedToMaterialRoles(seed, { contrast, properties: tonalProperties });
    for (const [role, originalRole, tonalRole] of roles) {
      for (const [variant, value] of [
        ["", original[originalRole]],
        ...(tonal ? [["-tonal", tonal[tonalRole]] as const] : []),
      ] as const) {
        const property = `--md-extended-color-${color}${family}${variant}-${role}`;
        if (!value) throw new Error(`Missing value for ${property}`);
        const [lightHex, darkHex] = value.match(hexColorPattern) ?? [];
        if (!lightHex || !darkHex) throw new Error(`Missing light/dark colours for ${property}`);
        const flags = schemeLightnessTokens(property, argbFromHex(lightHex), argbFromHex(darkHex));
        tokens.push({ property, value, flags });
      }
    }
  }
  return tokens;
}
