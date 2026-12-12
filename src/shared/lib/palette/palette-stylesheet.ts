import {
  type MaterialPaletteStyles,
  seedToMaterialPalettes,
} from "#/shared/lib/palette/image-palette";
import { code } from "#/utils";

import { contrastStylesheet } from "./contrast-stylesheet";

export const paletteAttribute = "data-palette";

const paletteHexPattern = /^[0-9a-f]{6}$/;

export const isPaletteHex = (hex: string) => paletteHexPattern.test(hex);

const declarationBlock = (styles: MaterialPaletteStyles) =>
  Object.entries(styles)
    .filter(([property]) => !property.endsWith("-is-light"))
    .map(([property, value]) => code.css`${property}:${String(value)}`)
    .join(";");

export function hexToPaletteStylesheet(hex: string, tertiaryHex?: string): string {
  if (!isPaletteHex(hex) || (tertiaryHex !== undefined && !isPaletteHex(tertiaryHex))) {
    throw new RangeError("Palette hex must be a lowercase six-digit rrggbb value");
  }
  const tertiarySeed = tertiaryHex === undefined ? undefined : `#${tertiaryHex}`;
  const { standard, medium, high } = seedToMaterialPalettes(`#${hex}`, tertiarySeed);
  const paletteValue = tertiaryHex === undefined ? hex : `${hex}.${tertiaryHex}`;
  const palette = `[${paletteAttribute}="${paletteValue}"]`;
  return contrastStylesheet(palette, {
    standard: declarationBlock(standard),
    medium: declarationBlock(medium),
    high: declarationBlock(high),
  });
}
