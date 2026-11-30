import * as v from "valibot";

import { Constants, type Enums } from "#types/supabase.gen";

export type ThemePreference = Enums<"theme_preference">;
export type ContrastPreference = Enums<"contrast_preference">;
export type DensityPreference = Enums<"density_preference">;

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

export const densityPreference = {
  name: "density",
  schema: v.picklist(Constants.public.Enums.density_preference),
  defaultValue: "medium",
} as const;

export const defaultSeedColor = "#009688";

export const seedColorPreference = {
  name: "seed_color",
  schema: v.nullable(
    v.pipe(
      v.string(),
      v.hexColor(),
      v.length(7),
      v.toLowerCase(),
      v.transform((hex) => (hex === defaultSeedColor ? null : hex)),
    ),
  ),
  defaultValue: null,
} as const;

export const soundPreference = {
  name: "sound",
  schema: v.boolean(),
  // Cookies store strings, so the fallback is parsed separately from server-function input.
  cookieSchema: v.pipe(v.string(), v.parseBoolean()),
  defaultValue: true,
} as const;
