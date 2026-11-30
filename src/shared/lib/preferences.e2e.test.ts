import type { Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { authenticationFixtures, createTest, expect } from "#e2e/fixtures";
import { getLocalSupabase } from "#e2e/fixtures/local-supabase";
import type { Database } from "#types/supabase.gen";

import type * as PreferencesModule from "./preferences";

type PreferenceAction =
  | "getThemePreference"
  | "getContrastPreference"
  | "getDensityPreference"
  | "setThemePreference"
  | "setContrastPreference"
  | "setDensityPreference";

async function callPreference(page: Page, action: PreferenceAction, value?: string) {
  return page.evaluate(
    async (input) => {
      const url = "/src/shared/lib/preferences.ts";
      const preferences: typeof PreferencesModule = await import(url);
      const fn = preferences[input.action];
      return Reflect.apply(fn, null, input.value === undefined ? [] : [{ data: input.value }]);
    },
    { action, value },
  );
}

const test = createTest({});
const signedInTest = test.extend(authenticationFixtures);

test("guests use validated cookies and defaults for each preference", async ({ page, context }) => {
  await page.goto("/");
  expect(await callPreference(page, "getThemePreference")).toBe("system");
  expect(await callPreference(page, "getContrastPreference")).toBe("system");
  expect(await callPreference(page, "getDensityPreference")).toBe("medium");

  await callPreference(page, "setThemePreference", "dark");
  await callPreference(page, "setContrastPreference", "high");
  await callPreference(page, "setDensityPreference", "small");
  await page.reload();
  expect(await callPreference(page, "getThemePreference")).toBe("dark");
  expect(await callPreference(page, "getContrastPreference")).toBe("high");
  expect(await callPreference(page, "getDensityPreference")).toBe("small");

  const cookies = await context.cookies();
  expect(cookies.find((cookie) => cookie.name === "keycaplendar-theme")).toMatchObject({
    value: "dark",
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
  });
  await context.addCookies([{ name: "keycaplendar-theme", value: "invalid", url: page.url() }]);
  expect(await callPreference(page, "getThemePreference")).toBe("system");
  expect((await context.cookies()).some((cookie) => cookie.name === "keycaplendar-theme")).toBe(
    false,
  );
});

test("invalid preference writes are rejected without changing cookies", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await callPreference(page, "setThemePreference", "dark");
  await expect(callPreference(page, "setThemePreference", "high")).rejects.toThrow();
  expect(await callPreference(page, "getThemePreference")).toBe("dark");
  expect(
    (await context.cookies()).find((cookie) => cookie.name === "keycaplendar-theme")?.value,
  ).toBe("dark");
});

signedInTest(
  "account preferences take precedence and updates preserve other fields",
  async ({ page, context, testUser }) => {
    const local = getLocalSupabase();
    const client = createClient<Database>(local.url, local.publishableKey);
    const { data: session, error: signInError } = await client.auth.signInWithPassword(testUser);
    if (signInError) throw signInError;
    const userId = session.user.id;

    await context.addCookies([
      { name: "keycaplendar-theme", value: "light", url: "http://127.0.0.1:3000" },
      { name: "keycaplendar-contrast", value: "high", url: "http://127.0.0.1:3000" },
    ]);
    await page.goto("/");
    expect(await callPreference(page, "getThemePreference")).toBe("light");
    expect(await callPreference(page, "getContrastPreference")).toBe("high");
    expect(await callPreference(page, "getDensityPreference")).toBe("medium");

    await callPreference(page, "setThemePreference", "dark");
    await callPreference(page, "setContrastPreference", "standard");
    await callPreference(page, "setDensityPreference", "large");
    const savedCookies = await context.cookies();
    expect(savedCookies.find((cookie) => cookie.name === "keycaplendar-theme")?.value).toBe("dark");
    expect(savedCookies.find((cookie) => cookie.name === "keycaplendar-contrast")?.value).toBe(
      "standard",
    );
    expect(savedCookies.find((cookie) => cookie.name === "keycaplendar-density")?.value).toBe(
      "large",
    );
    await expect(callPreference(page, "setDensityPreference", "dark")).rejects.toThrow();
    const { data: settings, error } = await client
      .from("user_settings")
      .select("theme, contrast, density")
      .eq("user_id", userId)
      .single();
    if (error) throw error;
    expect(settings).toEqual({ theme: "dark", contrast: "standard", density: "large" });
    expect(
      (await context.cookies()).find((cookie) => cookie.name === "keycaplendar-density")?.value,
    ).toBe("large");

    await context.addCookies([
      { name: "keycaplendar-theme", value: "light", url: page.url() },
      { name: "keycaplendar-contrast", value: "high", url: page.url() },
      { name: "keycaplendar-density", value: "small", url: page.url() },
    ]);
    await page.reload();
    expect(await callPreference(page, "getThemePreference")).toBe("dark");
    expect(await callPreference(page, "getContrastPreference")).toBe("standard");
    expect(await callPreference(page, "getDensityPreference")).toBe("large");

    const { error: clearError } = await client
      .from("user_settings")
      .update({ theme: null })
      .eq("user_id", userId);
    if (clearError) throw clearError;
    expect(await callPreference(page, "getThemePreference")).toBe("light");
    expect(await callPreference(page, "getContrastPreference")).toBe("standard");

    await callPreference(page, "setThemePreference", "light");
    expect(
      (await context.cookies()).find((cookie) => cookie.name === "keycaplendar-theme")?.value,
    ).toBe("light");
    await context.clearCookies({ name: /^sb-/ });
    expect(await callPreference(page, "getThemePreference")).toBe("light");
  },
);
