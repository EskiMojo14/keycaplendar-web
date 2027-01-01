import {
  colorStylePreference,
  defaultAccentColor,
  seedColorPickerFallback,
} from "#/shared/constants/preferences";
import type { ColorStylePreference } from "#/shared/constants/preferences";
import { harmonizedColorsHref, paletteLink } from "#/shared/lib/palette/palette-link";

import type { SeedColorOptions } from "./context";

export interface SitePaletteOptions extends SeedColorOptions {
  seedColor: string | null;
  colorStyle: ColorStylePreference;
}

/** The palette for the whole document, or `undefined` when the shipped theme supplies it. */
export function sitePalette({
  seedColor,
  accentColor,
  preservePrimaryChroma,
  colorStyle: style,
}: SitePaletteOptions) {
  if (!seedColor && style === colorStylePreference.defaultValue) return undefined;
  const primary = seedColor ?? seedColorPickerFallback;
  const accent = seedColor ? accentColor : defaultAccentColor;
  return {
    primary,
    accent,
    ...paletteLink({ primary, accent, preservePrimaryChroma, style }),
    harmonizedHref: harmonizedColorsHref({ primary, style }),
  };
}
