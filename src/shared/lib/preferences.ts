import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import * as v from "valibot";

import {
  themePreference as theme,
  contrastPreference as contrast,
  densityPreference as density,
  seedColorPreference as seedColor,
  soundPreference as sound,
  hapticsPreference as haptics,
} from "#/shared/constants/preferences";
import type {
  ThemePreference,
  ContrastPreference,
  DensityPreference,
} from "#/shared/constants/preferences";
import { withCurrentUser } from "#/shared/lib/auth/current-user";
import type { Database, TablesInsert } from "#types/supabase.gen";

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
  haptics: boolean;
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

const createPreferenceServerFn = createServerFn().middleware([withCurrentUser]);

const getPreference = createServerOnlyFn(
  async <Name extends keyof PreferenceValues>(
    supabase: SupabaseClient<Database>,
    userId: string | null,
    config: PreferenceConfig<Name>,
  ): Promise<PreferenceValues[Name]> => {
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
    userId: string | null,
    config: PreferenceConfig<Name>,
    value: PreferenceValues[Name],
  ) => {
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

export const getThemePreference = createPreferenceServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, context.currentUser?.sub ?? null, theme),
);

export const setThemePreference = createPreferenceServerFn({ method: "POST" })
  .validator(theme.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, theme, data),
  );

export const getContrastPreference = createPreferenceServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, context.currentUser?.sub ?? null, contrast),
);

export const setContrastPreference = createPreferenceServerFn({ method: "POST" })
  .validator(contrast.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, contrast, data),
  );

export const getDensityPreference = createPreferenceServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, context.currentUser?.sub ?? null, density),
);

export const setDensityPreference = createPreferenceServerFn({ method: "POST" })
  .validator(density.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, density, data),
  );

export const getSeedColorPreference = createPreferenceServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, context.currentUser?.sub ?? null, seedColor),
);

export const setSeedColorPreference = createPreferenceServerFn({ method: "POST" })
  .validator(seedColor.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, seedColor, data),
  );

export const getSoundPreference = createPreferenceServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, context.currentUser?.sub ?? null, sound),
);

export const setSoundPreference = createPreferenceServerFn({ method: "POST" })
  .validator(sound.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, sound, data),
  );

export const getHapticsPreference = createPreferenceServerFn({ method: "GET" }).handler(
  ({ context }) => getPreference(context.supabase, context.currentUser?.sub ?? null, haptics),
);

export const setHapticsPreference = createPreferenceServerFn({ method: "POST" })
  .validator(haptics.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, haptics, data),
  );
