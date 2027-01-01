import {
  argbFromHex,
  argbFromRgb,
  DynamicScheme,
  Hct,
  hexFromArgb,
  MaterialDynamicColors,
  QuantizerCelebi,
  Score,
  TonalPalette,
  Variant,
} from "@material/material-color-utilities";
import type { CSSProperties } from "react";

import { lightnessProperty, schemeLightnessValue } from "#/shared/lib/palette/foreground-lightness";
import { schemeLightnessTokens } from "#/shared/lib/palette/lightness-tokens";

export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array | Uint8ClampedArray;
  readonly colorSpace?: "srgb" | "display-p3";
}

export type MaterialPaletteStyles = CSSProperties & Record<`--md-sys-color-${string}`, string>;

export interface MaterialPalettes {
  standard: MaterialPaletteStyles;
  medium: MaterialPaletteStyles;
  high: MaterialPaletteStyles;
}

const seedColorPattern = /^#[0-9a-f]{6}$/;
const noSeedArgb = 0x00000000;
const contrastLevels = {
  standard: 0,
  medium: 0.5,
  high: 1,
} satisfies Record<keyof MaterialPalettes, number>;

export function imageToSeedColor(image: RgbaImage): string | null {
  return imageToSeedColors(image)[0] ?? null;
}

export function imageToSeedColors(image: RgbaImage): Array<string> {
  const { width, height, data, colorSpace } = image;
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0 ||
    data.length !== width * height * 4
  ) {
    throw new RangeError(
      "Expected positive image dimensions and exactly four RGBA bytes per pixel",
    );
  }
  if (colorSpace !== undefined && colorSpace !== "srgb") {
    throw new RangeError("Image pixels must use the sRGB color space");
  }

  const bytes = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const opaquePixels: Array<number> = [];
  for (let offset = 0; offset < bytes.byteLength; offset += 4) {
    if (bytes.getUint8(offset + 3) !== 255) continue;
    const red = bytes.getUint8(offset);
    const green = bytes.getUint8(offset + 1);
    const blue = bytes.getUint8(offset + 2);
    opaquePixels.push(argbFromRgb(red, green, blue));
  }
  if (opaquePixels.length === 0) {
    throw new RangeError("Image must contain at least one fully opaque pixel");
  }

  const colorPopulations = QuantizerCelebi.quantize(opaquePixels, 128);
  // The transparent fallback cannot match a seed chosen from opaque pixels.
  const colors = Score.score(colorPopulations, { desired: 4, fallbackColorARGB: noSeedArgb });
  if (colors.length === 0) throw new Error("Color scoring returned no result");
  return colors.filter((color) => color !== noSeedArgb).map(hexFromArgb);
}

function hctFromSeedColor(seedColor: string): Hct {
  if (!seedColorPattern.test(seedColor)) {
    throw new RangeError("Seed color must be an opaque sRGB color in lowercase #rrggbb format");
  }
  const argb = argbFromHex(seedColor);
  return Hct.fromInt(argb);
}

/**
 * Roles that only Material's 2025 colour spec defines. Our schemes use the 2021 spec, where they
 * don't fit the other accents: in dark themes, primary dim would be brighter than primary.
 */
const accentDimRoles = new Set(["primary_dim", "secondary_dim", "tertiary_dim", "error_dim"]);

export function materialPaletteRoles() {
  const colors = new MaterialDynamicColors();
  // allColors omits these roles, which are used by the project's existing tokens.
  return [
    ...colors.allColors.filter((role) => !accentDimRoles.has(role.name)),
    colors.surfaceVariant(),
    colors.surfaceTint(),
    colors.shadow(),
    colors.scrim(),
  ].map((role) => ({
    role,
    property: `--md-sys-color-${role.name.replaceAll("_", "-")}` as const,
  }));
}

/** The chroma Tonal Spot gives every primary palette, whatever its seed's own chroma. */
const tonalSpotChroma = 36;
/** How far Tonal Spot turns the primary seed's hue to generate a tertiary one, in degrees. */
const tertiaryHueRotation = 60;

export interface SeedPaletteOptions {
  /**
   * Supplies the tertiary palette. Otherwise it's generated from the primary seed's hue, with a
   * fixed chroma of 36 rather than Tonal Spot's weaker 24, to match the default theme. This applies
   * even when the primary keeps its own chroma, so a grey primary still gets a coloured tertiary.
   */
  tertiarySeed?: string;
  /** Keeps the primary seed's chroma rather than Tonal Spot's. Defaults to `false`. */
  preservePrimaryChroma?: boolean;
  /** Keeps the tertiary seed's chroma rather than Tonal Spot's. Defaults to `true`. */
  preserveTertiaryChroma?: boolean;
}

function seedTonalPalette(seed: Hct, preserveChroma: boolean) {
  return preserveChroma
    ? TonalPalette.fromHct(seed)
    : TonalPalette.fromHueAndChroma(seed.hue, tonalSpotChroma);
}

function createMaterialPalette(
  seedColor: string,
  contrast: keyof MaterialPalettes,
  {
    tertiarySeed,
    preservePrimaryChroma = false,
    preserveTertiaryChroma = true,
  }: SeedPaletteOptions = {},
): MaterialPaletteStyles {
  const sourceColorHct = hctFromSeedColor(seedColor);
  const primaryPalette = seedTonalPalette(sourceColorHct, preservePrimaryChroma);
  const tertiaryPalette =
    tertiarySeed === undefined
      ? TonalPalette.fromHueAndChroma(
          (sourceColorHct.hue + tertiaryHueRotation) % 360,
          tonalSpotChroma,
        )
      : seedTonalPalette(hctFromSeedColor(tertiarySeed), preserveTertiaryChroma);
  const scheme = (isDark: boolean) =>
    new DynamicScheme({
      sourceColorHct,
      isDark,
      contrastLevel: contrastLevels[contrast],
      variant: Variant.TONAL_SPOT,
      primaryPalette,
      tertiaryPalette,
    });
  const light = scheme(false);
  const dark = scheme(true);
  const styles: MaterialPaletteStyles = {};
  for (const { role, property } of materialPaletteRoles()) {
    const lightArgb = role.getArgb(light);
    const darkArgb = role.getArgb(dark);
    const lightColor = hexFromArgb(lightArgb);
    const darkColor = hexFromArgb(darkArgb);
    styles[property] = `light-dark(${lightColor}, ${darkColor})`;
    Object.assign(styles, schemeLightnessTokens(property, lightArgb, darkArgb));
    styles[lightnessProperty(property)] = schemeLightnessValue(property);
  }
  return styles;
}

export function seedToMaterialPalette(
  seedColor: string,
  contrast: keyof MaterialPalettes = "standard",
  options?: SeedPaletteOptions,
): MaterialPaletteStyles {
  return createMaterialPalette(seedColor, contrast, options);
}

export function seedToMaterialPalettes(
  seedColor: string,
  options?: SeedPaletteOptions,
): MaterialPalettes {
  return {
    standard: createMaterialPalette(seedColor, "standard", options),
    medium: createMaterialPalette(seedColor, "medium", options),
    high: createMaterialPalette(seedColor, "high", options),
  };
}

export function imageToMaterialPalette(image: RgbaImage): MaterialPaletteStyles | null {
  const seedColor = imageToSeedColor(image);
  return seedColor === null ? null : seedToMaterialPalette(seedColor);
}

export function imageToMaterialPalettes(image: RgbaImage): MaterialPalettes | null {
  const seedColor = imageToSeedColor(image);
  return seedColor === null ? null : seedToMaterialPalettes(seedColor);
}
