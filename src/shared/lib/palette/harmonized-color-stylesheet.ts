import { code } from "#/utils";

import { contrastStylesheet } from "./contrast-stylesheet";
import type { MaterialPalettes } from "./image-palette";
import { namedExtendedColorTokens } from "./named-extended-colors";
import { isPaletteHex, defaultPaletteStyle, type PaletteStyle } from "./palette-link";
import { paletteAttribute } from "./palette-stylesheet";
import { statusChartColorTokens } from "./status-chart-colors";

function declarationBlock(
  contrast: keyof MaterialPalettes,
  seed: string,
  style: PaletteStyle,
): string {
  const declarations: Array<string> = [];
  for (const { property, value, flags } of [
    ...namedExtendedColorTokens({ contrast, harmonizeWith: seed, style }),
    ...statusChartColorTokens({ contrast, harmonizeWith: seed }),
  ]) {
    declarations.push(code.css`${property}:${value}`);
    for (const [flag, flagValue] of Object.entries(flags)) {
      declarations.push(code.css`${flag}:${flagValue}`);
    }
  }
  return declarations.join(";");
}

export interface HarmonizedColorStylesheetOptions {
  /**
   * The elements the colours apply to. Defaults to every palette with the seed as its primary and
   * the same style, with or without a custom tertiary seed.
   */
  selector?: string;
  style?: PaletteStyle;
}

function paletteStyleSelector(hex: string, style: PaletteStyle): string {
  return style === defaultPaletteStyle
    ? `:is([${paletteAttribute}="${hex}"],[${paletteAttribute}^="${hex}."])`
    : // More specific than the default style's selector, which also matches this palette.
      `[${paletteAttribute}^="${hex}."][${paletteAttribute}$=".${style}"]`;
}

/** Builds the named extended and status chart colours harmonised with a palette's primary seed. */
export function hexToHarmonizedColorStylesheet(
  hex: string,
  {
    style = defaultPaletteStyle,
    selector = paletteStyleSelector(hex, style),
  }: HarmonizedColorStylesheetOptions = {},
): string {
  if (!isPaletteHex(hex)) {
    throw new RangeError("Palette hex must be a lowercase six-digit rrggbb value");
  }
  const seed = `#${hex}`;
  return contrastStylesheet(selector, {
    standard: declarationBlock("standard", seed, style),
    medium: declarationBlock("medium", seed, style),
    high: declarationBlock("high", seed, style),
  });
}
