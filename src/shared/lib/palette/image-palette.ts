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
import { isNeutralColor } from "#/shared/lib/palette/neutral";
import { defaultPaletteStyle, type PaletteStyle } from "#/shared/lib/palette/palette-link";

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

/** Older roles that the 2025 rules make identical to `surface` and `on-surface`. */
const duplicateRoles = new Set(["background", "on_background"]);

export function materialPaletteRoles() {
  const colors = new MaterialDynamicColors();
  // allColors omits these roles, which are used by the project's existing tokens.
  return [
    ...colors.allColors.filter(({ name }) => !duplicateRoles.has(name)),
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

/** Styles whose own rules set how colourful every palette is, and which hues go with the primary. */
const styleVariants = {
  neutral: Variant.NEUTRAL,
  vibrant: Variant.VIBRANT,
  expressive: Variant.EXPRESSIVE,
} satisfies Record<Exclude<PaletteStyle, "tonal">, Variant>;

export interface SeedPaletteOptions {
  /**
   * Supplies the tertiary palette. Otherwise it's generated from the primary seed. In the tonal
   * style, that's at another hue with a fixed chroma of 36, rather than Tonal Spot's weaker 24, or
   * as a softer version of the primary when that keeps its seed's chroma. Other styles choose it.
   */
  tertiarySeed?: string;
  /**
   * Marks the primary seed as a colour that represents something, so a grey seed stays grey. The
   * tonal style also keeps the seed's chroma rather than Tonal Spot's, and keeps the secondary and
   * neutral colours from being more colourful than the seed. Defaults to `false`.
   */
  preservePrimaryChroma?: boolean;
  /**
   * Keeps the tertiary seed's chroma rather than Tonal Spot's. Defaults to `true`. Other styles
   * always set the chroma, except that a grey seed stays grey.
   */
  preserveTertiaryChroma?: boolean;
  /** Defaults to `tonal`. */
  style?: PaletteStyle;
}

function seedTonalPalette(seed: Hct, preserveChroma: boolean) {
  return preserveChroma
    ? TonalPalette.fromHct(seed)
    : TonalPalette.fromHueAndChroma(seed.hue, tonalSpotChroma);
}

function generatedTertiaryPalette(primary: Hct, preservePrimaryChroma: boolean) {
  return preservePrimaryChroma
    ? TonalPalette.fromHueAndChroma(primary.hue, primary.chroma / 2)
    : TonalPalette.fromHueAndChroma((primary.hue + tertiaryHueRotation) % 360, tonalSpotChroma);
}

const limitChroma = ({ hue, chroma }: TonalPalette, limit: number) =>
  TonalPalette.fromHueAndChroma(hue, Math.min(chroma, limit));

function createTonalScheme(
  primary: Hct,
  contrastLevel: number,
  isDark: boolean,
  {
    tertiarySeed,
    preservePrimaryChroma = false,
    preserveTertiaryChroma = true,
  }: Omit<SeedPaletteOptions, "style">,
): DynamicScheme {
  const options = {
    sourceColorHct: primary,
    isDark,
    contrastLevel,
    variant: Variant.TONAL_SPOT,
    specVersion: "2025",
    primaryPalette: seedTonalPalette(primary, preservePrimaryChroma),
    tertiaryPalette:
      tertiarySeed === undefined
        ? generatedTertiaryPalette(primary, preservePrimaryChroma)
        : seedTonalPalette(hctFromSeedColor(tertiarySeed), preserveTertiaryChroma),
  } as const;
  const scheme = new DynamicScheme(options);
  if (!preservePrimaryChroma) return scheme;
  return new DynamicScheme({ ...options, ...limitedPalettes(scheme, primary.chroma) });
}

/** Keeps the palettes that follow the primary from being more colourful than its seed. */
const limitedPalettes = (scheme: DynamicScheme, limit: number) => ({
  secondaryPalette: limitChroma(scheme.secondaryPalette, limit),
  neutralPalette: limitChroma(scheme.neutralPalette, limit),
  neutralVariantPalette: limitChroma(scheme.neutralVariantPalette, limit),
});

/**
 * Seeds only supply hues, and the style sets their chroma. Greys have no meaningful hue, so those
 * that represent something stay grey instead.
 */
function createStyledScheme(
  primary: Hct,
  contrastLevel: number,
  isDark: boolean,
  {
    tertiarySeed,
    preservePrimaryChroma = false,
    style,
  }: SeedPaletteOptions & { style: keyof typeof styleVariants },
): DynamicScheme {
  const options = {
    sourceColorHct: primary,
    isDark,
    contrastLevel,
    variant: styleVariants[style],
    specVersion: "2025",
  } as const;
  const scheme = new DynamicScheme(options);
  const staysGrey = preservePrimaryChroma && isNeutralColor(hexFromArgb(primary.toInt()));
  const greys = staysGrey && {
    primaryPalette: limitChroma(scheme.primaryPalette, primary.chroma),
    tertiaryPalette: limitChroma(scheme.tertiaryPalette, primary.chroma),
    ...limitedPalettes(scheme, primary.chroma),
  };
  if (tertiarySeed === undefined) {
    return greys ? new DynamicScheme({ ...options, ...greys }) : scheme;
  }
  const tertiary = hctFromSeedColor(tertiarySeed);
  return new DynamicScheme({
    ...options,
    ...greys,
    tertiaryPalette: isNeutralColor(tertiarySeed)
      ? TonalPalette.fromHct(tertiary)
      : TonalPalette.fromHueAndChroma(tertiary.hue, scheme.tertiaryPalette.chroma),
  });
}

function createScheme(
  primary: Hct,
  contrastLevel: number,
  isDark: boolean,
  { style = defaultPaletteStyle, ...options }: SeedPaletteOptions,
): DynamicScheme {
  return style === "tonal"
    ? createTonalScheme(primary, contrastLevel, isDark, options)
    : createStyledScheme(primary, contrastLevel, isDark, { ...options, style });
}

function createMaterialPalette(
  seedColor: string,
  contrast: keyof MaterialPalettes,
  options: SeedPaletteOptions = {},
  roles = materialPaletteRoles(),
): MaterialPaletteStyles {
  const primary = hctFromSeedColor(seedColor);
  const light = createScheme(primary, contrastLevels[contrast], false, options);
  const dark = createScheme(primary, contrastLevels[contrast], true, options);
  const styles: MaterialPaletteStyles = {};
  for (const { role, property } of roles) {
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

/** Generates only some of a palette's roles, which is far quicker when many seeds need a few each. */
export function seedToMaterialRoles(
  seedColor: string,
  {
    contrast,
    properties,
    ...options
  }: SeedPaletteOptions & { contrast: keyof MaterialPalettes; properties: ReadonlySet<string> },
): MaterialPaletteStyles {
  const roles = materialPaletteRoles().filter(({ property }) => properties.has(property));
  return createMaterialPalette(seedColor, contrast, options, roles);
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
