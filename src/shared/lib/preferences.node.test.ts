import * as v from "valibot";
import { expect, expectTypeOf, test } from "vite-plus/test";

import { Constants } from "#types/supabase.gen";

import {
  contrastPreferenceSchema,
  densityPreferenceSchema,
  themePreferenceSchema,
} from "./preferences";
import type { ContrastPreference, DensityPreference, ThemePreference } from "./preferences";

test.each([
  ["theme", themePreferenceSchema, Constants.public.Enums.theme_preference, "high"],
  ["contrast", contrastPreferenceSchema, Constants.public.Enums.contrast_preference, "dark"],
  ["density", densityPreferenceSchema, Constants.public.Enums.density_preference, "dark"],
])(
  "%s preference decodes every database enum value and rejects invalid values",
  (_, schema, values, otherPreference) => {
    for (const value of values) {
      expect(v.parse(schema, value)).toBe(value);
    }

    expect(v.safeParse(schema, otherPreference).success).toBe(false);
    expect(v.safeParse(schema, "invalid").success).toBe(false);
    expect(v.safeParse(schema, null).success).toBe(false);
  },
);

test("preference schema output types match database enums", () => {
  expectTypeOf<v.InferOutput<typeof themePreferenceSchema>>().toEqualTypeOf<ThemePreference>();
  expectTypeOf<
    v.InferOutput<typeof contrastPreferenceSchema>
  >().toEqualTypeOf<ContrastPreference>();
  expectTypeOf<v.InferOutput<typeof densityPreferenceSchema>>().toEqualTypeOf<DensityPreference>();
});
