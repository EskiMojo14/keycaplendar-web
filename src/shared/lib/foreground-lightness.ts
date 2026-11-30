import { Contrast, lstarFromArgb } from "@material/material-color-utilities";

/** 1 where the inherited color scheme is dark, otherwise 0. Set in theme.css. */
export const schemeIsDarkProperty = "--md-sys-color-scheme-is-dark";

/** 1 where the current `color` is light, otherwise 0. Set by the PostCSS plugin. */
export const foregroundIsLightProperty = "--md-sys-color-foreground-is-light";

/** The current element's GRAD value. Set on every element in typography.css. */
export const foregroundGradeProperty = "--md-sys-typescale-grade";

const paletteColorPattern = /^--md-(?:sys|extended)-color-/;
const derivedPattern = /-is-(?:light(?:-in-(?:light|dark))?|dark)$/;

export const isPaletteColorProperty = (property: string) =>
  paletteColorPattern.test(property) && !derivedPattern.test(property);

export const isDerivedLightnessProperty = (property: string) => derivedPattern.test(property);

/** Names of a palette token's per-scheme lightness flags. */
export const schemeLightnessProperties = (property: string) => ({
  light: `${property}-is-light-in-light`,
  dark: `${property}-is-light-in-dark`,
});

/** Name of the lightness flag paired with a component-level color property. */
export const lightnessProperty = <Property extends string>(
  property: Property,
): `${Property}-is-light` => `${property}-is-light`;

/** Resolves a palette token's light/dark flags against the active color scheme. */
export const schemeLightnessValue = (property: string) => {
  const { light, dark } = schemeLightnessProperties(property);
  return `calc(var(${light}) + (var(${dark}) - var(${light})) * var(${schemeIsDarkProperty}, 0))`;
};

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
