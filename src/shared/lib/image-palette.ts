import {
  Hct,
  hexFromArgb,
  MaterialDynamicColors,
  SchemeTonalSpot,
  sourceColorFromImageBytes,
} from "@material/material-color-utilities";
import type { CSSProperties } from "react";

import {
  lightnessProperty,
  schemeLightnessTokens,
  schemeLightnessValue,
} from "#/shared/lib/foreground-lightness.ts";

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

function sourceColorFromImage(image: RgbaImage): Hct {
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

  // Material's image extraction ignores every pixel that isn't fully opaque.
  let hasOpaquePixel = false;
  for (let offset = 3; offset < data.length; offset += 4) {
    if (data[offset] !== 255) continue;
    hasOpaquePixel = true;
    break;
  }
  if (!hasOpaquePixel) {
    throw new RangeError("Image must contain at least one fully opaque pixel");
  }

  const bytes = new Uint8ClampedArray(data.buffer, data.byteOffset, data.byteLength);
  const sourceColor = sourceColorFromImageBytes(bytes);
  return Hct.fromInt(sourceColor);
}

function createMaterialPalette(sourceHct: Hct, contrast: number): MaterialPaletteStyles {
  const light = new SchemeTonalSpot(sourceHct, false, contrast);
  const dark = new SchemeTonalSpot(sourceHct, true, contrast);
  const colors = new MaterialDynamicColors();
  // allColors omits these roles, which are used by the project's existing tokens.
  const roles = [
    ...colors.allColors,
    colors.surfaceVariant(),
    colors.surfaceTint(),
    colors.shadow(),
    colors.scrim(),
  ];
  const styles: MaterialPaletteStyles = {};
  for (const role of roles) {
    const lightArgb = role.getArgb(light);
    const darkArgb = role.getArgb(dark);
    const lightColor = hexFromArgb(lightArgb);
    const darkColor = hexFromArgb(darkArgb);
    const token = role.name.replaceAll("_", "-");
    const property = `--md-sys-color-${token}` as const;
    styles[property] = `light-dark(${lightColor}, ${darkColor})`;
    Object.assign(styles, schemeLightnessTokens(property, lightArgb, darkArgb));
    styles[lightnessProperty(property)] = schemeLightnessValue(property);
  }
  return styles;
}

export function imageToMaterialPalette(image: RgbaImage): MaterialPaletteStyles {
  const sourceHct = sourceColorFromImage(image);
  return createMaterialPalette(sourceHct, 0);
}

export function imageToMaterialPalettes(image: RgbaImage): MaterialPalettes {
  const sourceHct = sourceColorFromImage(image);
  return {
    standard: createMaterialPalette(sourceHct, 0),
    medium: createMaterialPalette(sourceHct, 0.5),
    high: createMaterialPalette(sourceHct, 1),
  };
}
