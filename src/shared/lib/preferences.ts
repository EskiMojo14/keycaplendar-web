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

import {
  themePreference as theme,
  contrastPreference as contrast,
  densityPreference as density,
  seedColorPreference as seedColor,
  soundPreference as sound,
} from "#/shared/constants/preferences";
import type {
  ThemePreference,
  ContrastPreference,
  DensityPreference,
} from "#/shared/constants/preferences";
import type { Database, TablesInsert } from "#types/supabase.gen";

import { signedInFromClaims } from "./auth-claims";
import { createSupabaseServerFn } from "./supabase";

export type {
  ThemePreference,
  ContrastPreference,
  DensityPreference,
} from "#/shared/constants/preferences";

interface PreferenceValues {
  theme: ThemePreference;
  contrast: ContrastPreference;
  density: DensityPreference;
  seed_color: string | null;
  sound: boolean;
}

interface PreferenceConfig<Name extends keyof PreferenceValues> {
  name: Name;
  schema: v.GenericSchema<unknown, PreferenceValues[Name]>;
  cookieSchema?: v.GenericSchema<string, PreferenceValues[Name]>;
  defaultValue: PreferenceValues[Name];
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
      const cookieSchema = config.cookieSchema ?? config.schema;
      const result = v.safeParse(cookieSchema, cookie);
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
    const cookieName = `keycaplendar-${config.name}`;
    if (value === null) {
      deleteCookie(cookieName, { ...cookieOptions, secure });
    } else {
      const cookieValue = String(value);
      setCookie(cookieName, cookieValue, { ...cookieOptions, secure });
    }
  },
);

export const getThemePreference = createSupabaseServerFn({ method: "GET" }).handler(({ context }) =>
  getPreference(context.supabase, theme),
);

export const setThemePreference = createSupabaseServerFn({ method: "POST" })
  .validator(theme.schema)
  .handler(({ context, data }) => setPreference(context.supabase, theme, data));

export const getContrastPreference = createSupabaseServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, contrast),
);

export const setContrastPreference = createSupabaseServerFn({ method: "POST" })
  .validator(contrast.schema)
  .handler(({ context, data }) => setPreference(context.supabase, contrast, data));

export const getDensityPreference = createSupabaseServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, density),
);

export const setDensityPreference = createSupabaseServerFn({ method: "POST" })
  .validator(density.schema)
  .handler(({ context, data }) => setPreference(context.supabase, density, data));

export const getSeedColorPreference = createSupabaseServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, seedColor),
);

export const setSeedColorPreference = createSupabaseServerFn({ method: "POST" })
  .validator(seedColor.schema)
  .handler(({ context, data }) => setPreference(context.supabase, seedColor, data));

export const getSoundPreference = createSupabaseServerFn({ method: "GET" }).handler(({ context }) =>
  getPreference(context.supabase, sound),
);

export const setSoundPreference = createSupabaseServerFn({ method: "POST" })
  .validator(sound.schema)
  .handler(({ context, data }) => setPreference(context.supabase, sound, data));
