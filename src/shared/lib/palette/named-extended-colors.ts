import { argbFromHex, Blend, hexFromArgb } from "@material/material-color-utilities";

import { extendedColorSeeds } from "#/shared/constants/colors";

import { extendedColorTokens } from "./extended-color";
import type { ExtendedColorTokens } from "./extended-color";
import { seedToMaterialRoles } from "./image-palette";
import type { MaterialPalettes } from "./image-palette";
import { schemeLightnessTokens } from "./lightness-tokens";
import { isNeutralColor } from "./neutral";
import type { PaletteStyle } from "./palette-link";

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
  /** The colour style of the harmonised colours that follow one. Defaults to `tonal`. */
  style?: PaletteStyle;
}

const roles = [
  ["color", "color", "--md-sys-color-primary"],
  ["on-color", "onColor", "--md-sys-color-on-primary"],
  ["color-container", "colorContainer", "--md-sys-color-primary-container"],
  ["on-color-container", "onColorContainer", "--md-sys-color-on-primary-container"],
] as const satisfies ReadonlyArray<readonly [string, keyof ExtendedColorTokens, string]>;

const styledProperties = new Set<string>(roles.map(([, , property]) => property));

const hexColorPattern = /#[0-9a-f]{6}/g;

function harmonize(seed: string, source: string): string {
  return hexFromArgb(Blend.harmonize(argbFromHex(seed), argbFromHex(source)));
}

/**
 * The roles of every named extended colour. Without `harmonizeWith`, each seed keeps its own hue
 * and chroma, to represent a real colour. Harmonised colours also have `-styled` variants, whose
 * chroma follows the colour style, except that grey stays grey.
 */
export function namedExtendedColorTokens({
  contrast,
  harmonizeWith,
  style,
}: NamedExtendedColorOptions): Array<NamedExtendedColorToken> {
  const family = harmonizeWith === undefined ? "" : "-harmonized";
  const tokens: Array<NamedExtendedColorToken> = [];
  for (const [color, colorSeed] of extendedColorSeeds()) {
    const seed = harmonizeWith === undefined ? colorSeed : harmonize(colorSeed, harmonizeWith);
    const original = extendedColorTokens(seed, contrast);
    const styled =
      harmonizeWith === undefined
        ? undefined
        : seedToMaterialRoles(seed, {
            contrast,
            properties: styledProperties,
            preservePrimaryChroma: isNeutralColor(colorSeed),
            style,
          });
    for (const [role, originalRole, styledRole] of roles) {
      for (const [variant, value] of [
        ["", original[originalRole]],
        ...(styled ? [["-styled", styled[styledRole]] as const] : []),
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
