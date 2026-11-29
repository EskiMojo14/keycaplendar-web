import * as v from "valibot";

import { Constants } from "#types/supabase.gen";
import type { Enums } from "#types/supabase.gen";

export type ThemePreference = Enums<"theme_preference">;
export type ContrastPreference = Enums<"contrast_preference">;
export type DensityPreference = Enums<"density_preference">;

export const themePreferenceSchema = v.picklist(Constants.public.Enums.theme_preference);
export const contrastPreferenceSchema = v.picklist(Constants.public.Enums.contrast_preference);
export const densityPreferenceSchema = v.picklist(Constants.public.Enums.density_preference);
