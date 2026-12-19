import { argbFromHex } from "@material/material-color-utilities";

import { code } from "#/utils";

import { contrastStylesheet } from "./contrast-stylesheet";
import { extendedColorTokens } from "./extended-color";
import type { ExtendedColorTokens } from "./extended-color";
import { lightnessProperty, schemeLightnessValue } from "./foreground-lightness";
import { seedToMaterialPalette } from "./image-palette";
import type { MaterialPalettes } from "./image-palette";
import { schemeLightnessTokens } from "./lightness-tokens";
import { isPaletteHex } from "./palette-stylesheet";

export const extendedColorAttribute = "data-extended-color";

const hexColorPattern = /#[0-9a-f]{6}/g;

function declarationBlock(tokens: ExtendedColorTokens, prefix = "--md-extended-color"): string {
  const declarations: Array<string> = [];
  const roles = [
    [`${prefix}-color`, tokens.color],
    [`${prefix}-on-color`, tokens.onColor],
    [`${prefix}-color-container`, tokens.colorContainer],
    [`${prefix}-on-color-container`, tokens.onColorContainer],
  ] as const;
  for (const [property, value] of roles) {
    const [light, dark] = value.match(hexColorPattern) ?? [];
    if (!light || !dark) throw new Error(`Missing light/dark colours for ${property}`);
    const flags = schemeLightnessTokens(property, argbFromHex(light), argbFromHex(dark));
    declarations.push(code.css`${property}:${value}`);
    for (const [name, flag] of Object.entries(flags)) declarations.push(code.css`${name}:${flag}`);
    declarations.push(code.css`${lightnessProperty(property)}:${schemeLightnessValue(property)}`);
  }
  return declarations.join(";");
}

export function hexToExtendedColorStylesheet(hex: string): string {
  if (!isPaletteHex(hex)) {
    throw new RangeError("Extended color hex must be a lowercase six-digit rrggbb value");
  }
  const color = `#${hex}`;
  const selector = `[${extendedColorAttribute}="${hex}"]`;
  function declarations(contrast: keyof MaterialPalettes): string {
    const palette = seedToMaterialPalette(color, contrast);
    const tonalColor = palette["--md-sys-color-primary"];
    const tonalOnColor = palette["--md-sys-color-on-primary"];
    const tonalContainer = palette["--md-sys-color-primary-container"];
    const tonalOnContainer = palette["--md-sys-color-on-primary-container"];
    if (!tonalColor || !tonalOnColor || !tonalContainer || !tonalOnContainer) {
      throw new Error("Missing tonal extended colour roles");
    }
    const tonal: ExtendedColorTokens = {
      color: tonalColor,
      onColor: tonalOnColor,
      colorContainer: tonalContainer,
      onColorContainer: tonalOnContainer,
    };
    return [
      declarationBlock(extendedColorTokens(color, contrast)),
      declarationBlock(tonal, "--md-extended-color-tonal"),
    ].join(";");
  }
  return contrastStylesheet(selector, {
    standard: declarations("standard"),
    medium: declarations("medium"),
    high: declarations("high"),
  });
}
