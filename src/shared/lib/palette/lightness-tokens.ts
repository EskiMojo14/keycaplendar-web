import { Contrast, lstarFromArgb } from "@material/material-color-utilities";

import { schemeLightnessProperties } from "./foreground-lightness";

/** A color is light when black text would contrast with it better than white text. */
export function isLightColor(argb: number): boolean {
  const tone = lstarFromArgb(argb);
  return Contrast.ratioOfTones(tone, 0) > Contrast.ratioOfTones(tone, 100);
}

export function schemeLightnessTokens(
  property: string,
  lightArgb: number,
  darkArgb: number,
): Record<string, "0" | "1"> {
  const names = schemeLightnessProperties(property);
  return {
    [names.light]: isLightColor(lightArgb) ? "1" : "0",
    [names.dark]: isLightColor(darkArgb) ? "1" : "0",
  };
}
