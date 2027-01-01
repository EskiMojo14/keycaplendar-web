/** The Material colour styles a palette can use. Tonal is Material's Tonal Spot. */
export const paletteStyles = ["tonal", "neutral", "vibrant", "expressive"] as const;

export type PaletteStyle = (typeof paletteStyles)[number];

export const defaultPaletteStyle = "tonal" satisfies PaletteStyle;

export interface SeedPalette {
  /** The primary seed, as `#rrggbb`. */
  primary: string;
  /** A separate tertiary seed, as `#rrggbb`. */
  accent?: string | null;
  /** Keeps the primary seed's own chroma, for a colour someone chose to represent a keyset. */
  preservePrimaryChroma?: boolean;
  /** How colourful the palette is, and how its hues relate. Defaults to `tonal`. */
  style?: PaletteStyle;
}

/**
 * The versioned path of every palette stylesheet. Increment the version here, in the route paths
 * and in the cache ID whenever the generated output changes.
 */
export const palettesPath = "/palettes/v4";

/** The path segment and selector suffix of palettes that keep their primary seed's chroma. */
const preserved = "preserved";

export interface PaletteSelectorOptions {
  hex: string;
  tertiaryHex?: string;
  preservePrimaryChroma?: boolean;
  style?: PaletteStyle;
}

/**
 * The `data-palette` value a palette stylesheet targets. It always starts with the primary, and
 * names every style but the default.
 */
export function paletteSelector({
  hex,
  tertiaryHex,
  preservePrimaryChroma,
  style = defaultPaletteStyle,
}: PaletteSelectorOptions): string {
  return [
    hex,
    tertiaryHex,
    preservePrimaryChroma ? preserved : undefined,
    style === defaultPaletteStyle ? undefined : style,
  ]
    .filter((part) => part !== undefined)
    .join(".");
}

/** The stylesheet for a palette, and the `data-palette` value that applies it. */
export function paletteLink({
  primary,
  accent,
  preservePrimaryChroma,
  style = defaultPaletteStyle,
}: SeedPalette) {
  const hex = primary.slice(1);
  const tertiaryHex = accent?.slice(1);
  const path = [style, preservePrimaryChroma ? preserved : undefined, hex, tertiaryHex]
    .filter((part) => part !== undefined)
    .join("/");
  return {
    selector: paletteSelector({ hex, tertiaryHex, preservePrimaryChroma, style }),
    href: `${palettesPath}/${path}.css`,
  };
}

/**
 * The versioned path of every harmonised-colour stylesheet. Increment it, as with `palettesPath`,
 * whenever the generated output changes.
 */
export const harmonizedColorsPath = "/harmonized-colors/v2";

/** The stylesheet of named extended colours harmonised with a palette's primary. */
export const harmonizedColorsHref = ({
  primary,
  style = defaultPaletteStyle,
}: Pick<SeedPalette, "primary" | "style">) =>
  `${harmonizedColorsPath}/${style}/${primary.slice(1)}.css`;
