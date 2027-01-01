import { mutationOptions, queryOptions } from "@tanstack/react-query";
import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { deleteCookie, getCookie, getRequest, setCookie } from "@tanstack/react-start/server";
import * as v from "valibot";

import {
  themePreference as theme,
  contrastPreference as contrast,
  colorStylePreference as colorStyle,
  densityPreference as density,
  viewPreference as view,
  seedColorPreference as seedColor,
  seedPaletteSchema,
  preservePrimaryChromaPreference as preservePrimaryChroma,
  soundPreference as sound,
  hapticsPreference as haptics,
} from "#/shared/constants/preferences";
import type {
  ThemePreference,
  ContrastPreference,
  ColorStylePreference,
  DensityPreference,
  ViewPreference,
} from "#/shared/constants/preferences";
import { withCurrentUser } from "#/shared/lib/auth/current-user";
import type { AppSupabaseClient, Tables, TablesInsert } from "#types/supabase";

export type {
  ThemePreference,
  ContrastPreference,
  ColorStylePreference,
  DensityPreference,
  ViewPreference,
} from "#/shared/constants/preferences";

interface PreferenceValues {
  theme: ThemePreference;
  contrast: ContrastPreference;
  color_style: ColorStylePreference;
  density: DensityPreference;
  view: ViewPreference;
  seed_color: string | null;
  accent_color: string | null;
  preserve_primary_chroma: boolean;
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

const preferenceCookieName = (name: keyof PreferenceValues) => `keycaplendar-${name}`;

/** Every cookie that can change the server-rendered preferences. */
export const preferenceCookieNames = (
  [
    theme.name,
    contrast.name,
    colorStyle.name,
    density.name,
    view.name,
    seedColor.name,
    "accent_color",
    preservePrimaryChroma.name,
    sound.name,
    haptics.name,
  ] satisfies Array<keyof PreferenceValues>
).map(preferenceCookieName);

const createPreferenceServerFn = createServerFn().middleware([withCurrentUser]);

const getPreference = createServerOnlyFn(
  <Name extends keyof PreferenceValues>(
    settings: Tables<"user_settings"> | null,
    config: PreferenceConfig<Name>,
  ): PreferenceValues[Name] => {
    const value = settings?.[config.name];
    if (value != null) return v.parse(config.schema, value);

    const cookieName = preferenceCookieName(config.name);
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
    supabase: AppSupabaseClient,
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
    const cookieName = preferenceCookieName(config.name);
    if (value === null) {
      deleteCookie(cookieName, { ...cookieOptions, secure });
    } else {
      const cookieValue = String(value);
      setCookie(cookieName, cookieValue, { ...cookieOptions, secure });
    }
  },
);

export const getPreferencesFn = createPreferenceServerFn({ method: "GET" }).handler(
  async ({ context }) => {
    let settings: Tables<"user_settings"> | null = null;
    if (context.currentUser) {
      const { data, error } = await context.supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", context.currentUser.sub)
        .maybeSingle();
      if (error) throw error;
      settings = data;
    }
    return {
      theme: getPreference(settings, theme),
      contrast: getPreference(settings, contrast),
      colorStyle: getPreference(settings, colorStyle),
      density: getPreference(settings, density),
      view: getPreference(settings, view),
      seedColor: getPreference(settings, seedColor),
      accentColor:
        settings?.seed_color != null
          ? v.parse(seedColor.schema, settings.accent_color)
          : getPreference(settings, { ...seedColor, name: "accent_color" }),
      // The column is never null, so read the cookie directly while the account has no seed.
      preservePrimaryChroma:
        settings?.seed_color != null
          ? settings.preserve_primary_chroma
          : getPreference(null, preservePrimaryChroma),
      sound: getPreference(settings, sound),
      haptics: getPreference(settings, haptics),
    };
  },
);

export const getPreferences = (userId?: string | null) =>
  queryOptions({
    // Omit the identity to match every preferences query; null identifies a guest.
    queryKey: userId === undefined ? ["preferences"] : ["preferences", userId],
    queryFn: ({ signal }) => getPreferencesFn({ signal }),
  });

export const setThemePreferenceFn = createPreferenceServerFn({ method: "POST" })
  .validator(theme.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, theme, data),
  );

export const setContrastPreferenceFn = createPreferenceServerFn({ method: "POST" })
  .validator(contrast.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, contrast, data),
  );

export const setColorStylePreferenceFn = createPreferenceServerFn({ method: "POST" })
  .validator(colorStyle.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, colorStyle, data),
  );

export const setDensityPreferenceFn = createPreferenceServerFn({ method: "POST" })
  .validator(density.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, density, data),
  );

export const setViewPreferenceFn = createPreferenceServerFn({ method: "POST" })
  .validator(view.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, view, data),
  );

export const setSeedColorPreferenceFn = createPreferenceServerFn({ method: "POST" })
  .validator(seedPaletteSchema)
  .handler(async ({ context, data }) => {
    if (context.currentUser) {
      const { error } = await context.supabase.from("user_settings").upsert({
        user_id: context.currentUser.sub,
        seed_color: data.seedColor,
        accent_color: data.accentColor,
        preserve_primary_chroma: data.preservePrimaryChroma,
      });
      if (error) throw error;
    }
    const secure = new URL(getRequest().url).protocol === "https:";
    for (const [name, value] of [
      ["seed_color", data.seedColor],
      ["accent_color", data.accentColor],
      [preservePrimaryChroma.name, data.preservePrimaryChroma ? "true" : null],
    ] as const) {
      const cookieName = preferenceCookieName(name);
      if (value === null) deleteCookie(cookieName, { ...cookieOptions, secure });
      else setCookie(cookieName, value, { ...cookieOptions, secure });
    }
  });

export const setSoundPreferenceFn = createPreferenceServerFn({ method: "POST" })
  .validator(sound.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, sound, data),
  );

export const setHapticsPreferenceFn = createPreferenceServerFn({ method: "POST" })
  .validator(haptics.schema)
  .handler(({ context, data }) =>
    setPreference(context.supabase, context.currentUser?.sub ?? null, haptics, data),
  );

function preferenceMutation<Value>(save: (options: { data: Value }) => Promise<void>) {
  return mutationOptions({
    mutationFn: (value: Value) => save({ data: value }),
    onSuccess: async (_result, _value, _onMutateResult, { client }) => {
      await client.cancelQueries({ queryKey: getPreferences().queryKey });
      await client.invalidateQueries({ queryKey: getPreferences().queryKey, refetchType: "none" });
    },
  });
}

export const setThemePreference = () => preferenceMutation(setThemePreferenceFn);
export const setContrastPreference = () => preferenceMutation(setContrastPreferenceFn);
export const setColorStylePreference = () => preferenceMutation(setColorStylePreferenceFn);
export const setDensityPreference = () => preferenceMutation(setDensityPreferenceFn);
export const setViewPreference = () => preferenceMutation(setViewPreferenceFn);
export const setSeedColorPreference = () => preferenceMutation(setSeedColorPreferenceFn);
export const setSoundPreference = () => preferenceMutation(setSoundPreferenceFn);
export const setHapticsPreference = () => preferenceMutation(setHapticsPreferenceFn);
