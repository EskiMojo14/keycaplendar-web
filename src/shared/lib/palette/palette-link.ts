export interface SeedPalette {
  /** The primary seed, as `#rrggbb`. */
  primary: string;
  /** A separate tertiary seed, as `#rrggbb`. */
  accent?: string | null;
  /** Keeps the primary seed's own chroma, for a colour someone chose to represent a keyset. */
  preservePrimaryChroma?: boolean;
}

/**
 * The versioned path of every palette stylesheet. Increment the version here, in the route paths
 * and in the cache ID whenever the generated output changes.
 */
export const palettesPath = "/palettes/v2";

/** The path segment and selector suffix of palettes that keep their primary seed's chroma. */
const preserved = "preserved";

export interface PaletteSelectorOptions {
  hex: string;
  tertiaryHex?: string;
  preservePrimaryChroma?: boolean;
}

/** The `data-palette` value a palette stylesheet targets. It always starts with the primary. */
export function paletteSelector({
  hex,
  tertiaryHex,
  preservePrimaryChroma,
}: PaletteSelectorOptions): string {
  return [hex, tertiaryHex, preservePrimaryChroma ? preserved : undefined]
    .filter((part) => part !== undefined)
    .join(".");
}

/** The stylesheet for a palette, and the `data-palette` value that applies it. */
export function paletteLink({ primary, accent, preservePrimaryChroma }: SeedPalette) {
  const hex = primary.slice(1);
  const tertiaryHex = accent?.slice(1);
  const path = [preservePrimaryChroma ? preserved : undefined, hex, tertiaryHex]
    .filter((part) => part !== undefined)
    .join("/");
  return {
    selector: paletteSelector({ hex, tertiaryHex, preservePrimaryChroma }),
    href: `${palettesPath}/${path}.css`,
  };
}
