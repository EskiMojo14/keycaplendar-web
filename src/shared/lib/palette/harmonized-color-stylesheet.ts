import { code } from "#/utils";

import { contrastStylesheet } from "./contrast-stylesheet";
import type { MaterialPalettes } from "./image-palette";
import { namedExtendedColorTokens } from "./named-extended-colors";
import { isPaletteHex, paletteAttribute } from "./palette-stylesheet";

function declarationBlock(contrast: keyof MaterialPalettes, seed: string): string {
  const declarations: Array<string> = [];
  for (const { property, value, flags } of namedExtendedColorTokens({
    contrast,
    harmonizeWith: seed,
  })) {
    declarations.push(code.css`${property}:${value}`);
    for (const [flag, flagValue] of Object.entries(flags)) {
      declarations.push(code.css`${flag}:${flagValue}`);
    }
  }
  return declarations.join(";");
}

/**
 * Builds the named extended colours harmonised with a palette's primary seed, scoped to every
 * palette with that primary, with or without a custom tertiary seed.
 */
export function hexToHarmonizedColorStylesheet(hex: string): string {
  if (!isPaletteHex(hex)) {
    throw new RangeError("Palette hex must be a lowercase six-digit rrggbb value");
  }
  const seed = `#${hex}`;
  const selector = `:is([${paletteAttribute}="${hex}"],[${paletteAttribute}^="${hex}."])`;
  return contrastStylesheet(selector, {
    standard: declarationBlock("standard", seed),
    medium: declarationBlock("medium", seed),
    high: declarationBlock("high", seed),
  });
}
