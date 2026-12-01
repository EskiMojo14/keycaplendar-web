import {
  type MaterialPaletteStyles,
  seedToMaterialPalettes,
} from "#/shared/lib/palette/image-palette.ts";

export const paletteAttribute = "data-palette";

const paletteHexPattern = /^[0-9a-f]{6}$/;

export const isPaletteHex = (hex: string) => paletteHexPattern.test(hex);

const declarationBlock = (styles: MaterialPaletteStyles) =>
  Object.entries(styles)
    .filter(([property]) => !property.endsWith("-is-light"))
    .map(([property, value]) => `${property}:${String(value)}`)
    .join(";");

// Mirrors the contrast selectors in src/shared/styles/theme.css, scoped to one palette.
export function hexToPaletteStylesheet(hex: string): string {
  if (!isPaletteHex(hex)) {
    throw new RangeError("Palette hex must be a lowercase six-digit rrggbb value");
  }
  const { standard, medium, high } = seedToMaterialPalettes(`#${hex}`);
  const palette = `[${paletteAttribute}="${hex}"]`;
  return [
    `${palette},[data-contrast="standard"] ${palette}{${declarationBlock(standard)}}`,
    `@media (prefers-contrast:more){:where(:root:not([data-contrast]),[data-contrast="system"]) ${palette}{${declarationBlock(high)}}}`,
    `[data-contrast="medium"] ${palette}{${declarationBlock(medium)}}`,
    `[data-contrast="high"] ${palette}{${declarationBlock(high)}}`,
  ].join("\n");
}
