import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerOnlyFn } from "@tanstack/react-start";
import {
  deleteCookie,
  getCookie,
  getRequest,
  setCookie,
  setResponseHeader,
} from "@tanstack/react-start/server";
import * as v from "valibot";

import type { Database, TablesInsert } from "#types/supabase.gen";
import { Constants } from "#types/supabase.gen";
import type { Enums } from "#types/supabase.gen";

import { signedInFromClaims } from "./auth-claims";
import { createSupabaseServerFn } from "./supabase";

interface PreferenceValues {
  theme: ThemePreference;
  contrast: ContrastPreference;
  density: DensityPreference;
}

interface PreferenceConfig<Name extends keyof PreferenceValues> {
  name: Name;
  schema: v.GenericSchema<unknown, PreferenceValues[Name]>;
  defaultValue: PreferenceValues[Name];
}

function createPreference<Name extends keyof PreferenceValues>(
  name: Name,
  options: readonly [NoInfer<PreferenceValues[Name]>, ...Array<NoInfer<PreferenceValues[Name]>>],
  defaultValue: NoInfer<PreferenceValues[Name]>,
) {
  return { name, schema: v.picklist(options), defaultValue } satisfies PreferenceConfig<Name>;
}

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 365,
} as const;

const currentUserId = createServerOnlyFn(async (supabase: SupabaseClient<Database>) => {
  const result = await supabase.auth.getClaims();
  if (!signedInFromClaims(result) || !result.data) return null;
  return result.data.claims.sub;
});

const getPreference = createServerOnlyFn(
  async <Name extends keyof PreferenceValues>(
    supabase: SupabaseClient<Database>,
    config: PreferenceConfig<Name>,
  ): Promise<PreferenceValues[Name]> => {
    setResponseHeader("Cache-Control", "private, no-store");
    const userId = await currentUserId(supabase);
    if (userId) {
      const { data, error } = await supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      const value = data?.[config.name];
      if (value != null) return v.parse(config.schema, value);
    }

    const cookieName = `keycaplendar-${config.name}`;
    const cookie = getCookie(cookieName);
    if (cookie !== undefined) {
      const result = v.safeParse(config.schema, cookie);
      if (result.success) return result.output;
      console.warn(`Discarding invalid ${config.name} preference cookie.`);
      const secure = new URL(getRequest().url).protocol === "https:";
      deleteCookie(cookieName, { ...cookieOptions, secure });
    }
    return config.defaultValue;
  },
);

const setPreference = createServerOnlyFn(
  async <Name extends keyof PreferenceValues>(
    supabase: SupabaseClient<Database>,
    config: PreferenceConfig<Name>,
    value: PreferenceValues[Name],
  ) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const userId = await currentUserId(supabase);
    if (userId) {
      const update: TablesInsert<"user_settings"> = { user_id: userId, [config.name]: value };
      const { error } = await supabase.from("user_settings").upsert(update);
      if (error) throw error;
    }
    const secure = new URL(getRequest().url).protocol === "https:";
    setCookie(`keycaplendar-${config.name}`, value, { ...cookieOptions, secure });
  },
);

export type ThemePreference = Enums<"theme_preference">;
const theme = createPreference("theme", Constants.public.Enums.theme_preference, "system");

export const getThemePreference = createSupabaseServerFn({ method: "GET" }).handler(({ context }) =>
  getPreference(context.supabase, theme),
);

export const setThemePreference = createSupabaseServerFn({ method: "POST" })
  .validator(theme.schema)
  .handler(({ context, data }) => setPreference(context.supabase, theme, data));

export type ContrastPreference = Enums<"contrast_preference">;
const contrast = createPreference("contrast", Constants.public.Enums.contrast_preference, "system");

export const getContrastPreference = createSupabaseServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, contrast),
);

export const setContrastPreference = createSupabaseServerFn({ method: "POST" })
  .validator(contrast.schema)
  .handler(({ context, data }) => setPreference(context.supabase, contrast, data));

export type DensityPreference = Enums<"density_preference">;
const density = createPreference("density", Constants.public.Enums.density_preference, "medium");

export const getDensityPreference = createSupabaseServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, density),
);

export const setDensityPreference = createSupabaseServerFn({ method: "POST" })
  .validator(density.schema)
  .handler(({ context, data }) => setPreference(context.supabase, density, data));
