import { argbFromHex } from "@material/material-color-utilities";

import { code } from "#/utils";

import { contrastStylesheet } from "./contrast-stylesheet";
import { extendedColorTokens } from "./extended-color";
import type { ExtendedColorTokens } from "./extended-color";
import { lightnessProperty, schemeLightnessValue } from "./foreground-lightness";
import { schemeLightnessTokens } from "./lightness-tokens";
import { isPaletteHex } from "./palette-stylesheet";

export const extendedColorAttribute = "data-extended-color";

const hexColorPattern = /#[0-9a-f]{6}/g;

function declarationBlock(tokens: ExtendedColorTokens): string {
  const declarations: Array<string> = [];
  const roles = [
    ["--md-extended-color-color", tokens.color],
    ["--md-extended-color-on-color", tokens.onColor],
    ["--md-extended-color-color-container", tokens.colorContainer],
    ["--md-extended-color-on-color-container", tokens.onColorContainer],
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
  return contrastStylesheet(selector, {
    standard: declarationBlock(extendedColorTokens(color, "standard")),
    medium: declarationBlock(extendedColorTokens(color, "medium")),
    high: declarationBlock(extendedColorTokens(color, "high")),
  });
}
