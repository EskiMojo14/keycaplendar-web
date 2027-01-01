import * as v from "valibot";

import { Constants, type Enums } from "#types/supabase";

export type ThemePreference = Enums<"theme_preference">;
export type ContrastPreference = Enums<"contrast_preference">;
export type ColorStylePreference = Enums<"color_style_preference">;
export type DensityPreference = Enums<"density_preference">;
export type ViewPreference = Enums<"view_preference">;

export const themePreference = {
  name: "theme",
  schema: v.picklist(Constants.public.Enums.theme_preference),
  defaultValue: "system",
} as const;

export const contrastPreference = {
  name: "contrast",
  schema: v.picklist(Constants.public.Enums.contrast_preference),
  defaultValue: "system",
} as const;

export const colorStylePreference = {
  name: "color_style",
  schema: v.picklist(Constants.public.Enums.color_style_preference),
  defaultValue: "tonal",
} as const;

export const densityPreference = {
  name: "density",
  schema: v.picklist(Constants.public.Enums.density_preference),
  defaultValue: "medium",
} as const;

export const viewPreference = {
  name: "view",
  schema: v.picklist(Constants.public.Enums.view_preference),
  defaultValue: "card",
} as const;

/**
 * The default theme's primary seed. Without a saved seed, the picker displays it, and every colour
 * style but the default one generates the site's palette from it.
 */
export const seedColorPickerFallback = "#009688";

/** The default theme's tertiary seed. */
export const defaultAccentColor = "#ffab91";

export const seedColorPreference = {
  name: "seed_color",
  schema: v.nullable(v.pipe(v.string(), v.hexColor(), v.length(7), v.toLowerCase())),
  defaultValue: null,
} as const;

/** Whether the saved seed keeps its own chroma, as a keyset's assigned primary does. */
export const preservePrimaryChromaPreference = {
  name: "preserve_primary_chroma",
  schema: v.boolean(),
  cookieSchema: v.pipe(v.string(), v.parseBoolean()),
  defaultValue: false,
} as const;

export const seedPaletteSchema = v.pipe(
  v.object({
    seedColor: seedColorPreference.schema,
    accentColor: seedColorPreference.schema,
    preservePrimaryChroma: preservePrimaryChromaPreference.schema,
  }),
  v.check(
    ({ seedColor, accentColor, preservePrimaryChroma }) =>
      seedColor !== null || (accentColor === null && !preservePrimaryChroma),
  ),
);

export type SeedPalettePreference = v.InferOutput<typeof seedPaletteSchema>;

export const soundPreference = {
  name: "sound",
  schema: v.boolean(),
  // Cookies store strings, so the fallback is parsed separately from server-function input.
  cookieSchema: v.pipe(v.string(), v.parseBoolean()),
  defaultValue: false,
} as const;

export const hapticsPreference = {
  name: "haptics",
  schema: v.boolean(),
  cookieSchema: v.pipe(v.string(), v.parseBoolean()),
  defaultValue: true,
} as const;
