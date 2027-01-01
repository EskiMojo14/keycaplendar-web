import {
  type MaterialPaletteStyles,
  seedToMaterialPalettes,
} from "#/shared/lib/palette/image-palette";
import { code } from "#/utils";

import { contrastStylesheet } from "./contrast-stylesheet";
import { paletteSelector, type PaletteSelectorOptions } from "./palette-link";

export const paletteAttribute = "data-palette";

const paletteHexPattern = /^[0-9a-f]{6}$/;

export const isPaletteHex = (hex: string) => paletteHexPattern.test(hex);

const declarationBlock = (styles: MaterialPaletteStyles) =>
  Object.entries(styles)
    .filter(([property]) => !property.endsWith("-is-light"))
    .map(([property, value]) => code.css`${property}:${String(value)}`)
    .join(";");

export function hexToPaletteStylesheet(
  hex: string,
  { tertiaryHex, preservePrimaryChroma, style }: Omit<PaletteSelectorOptions, "hex"> = {},
): string {
  if (!isPaletteHex(hex) || (tertiaryHex !== undefined && !isPaletteHex(tertiaryHex))) {
    throw new RangeError("Palette hex must be a lowercase six-digit rrggbb value");
  }
  const { standard, medium, high } = seedToMaterialPalettes(`#${hex}`, {
    tertiarySeed: tertiaryHex === undefined ? undefined : `#${tertiaryHex}`,
    preservePrimaryChroma,
    style,
  });
  const selector = paletteSelector({ hex, tertiaryHex, preservePrimaryChroma, style });
  return contrastStylesheet(`[${paletteAttribute}="${selector}"]`, {
    standard: declarationBlock(standard),
    medium: declarationBlock(medium),
    high: declarationBlock(high),
  });
}
