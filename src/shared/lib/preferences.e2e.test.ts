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
  | "getSeedColorPreference"
  | "getHapticsPreference"
  | "setHapticsPreference"
  | "setSeedColorPreference"
  | "setThemePreference"
  | "setContrastPreference"
  | "setDensityPreference";

async function callPreference(
  page: Page,
  action: PreferenceAction,
  value?: string | boolean | null,
) {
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

test("the Preferences button waits for client hydration", async ({ page }) => {
  const scripts = Promise.withResolvers<void>();
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "script") await scripts.promise;
    await route.continue();
  });

  const preferences = page.getByRole("button", { name: "Preferences" });
  try {
    await page.goto("/", { waitUntil: "commit" });
    await expect(preferences).toBeDisabled();
  } finally {
    scripts.resolve();
  }
  await preferences.click();
  await expect(page.getByRole("dialog", { name: "Preferences" })).toBeVisible();
});

test("guests use validated cookies and defaults for each preference", async ({ page, context }) => {
  await page.goto("/");
  expect(await callPreference(page, "getThemePreference")).toBe("system");
  expect(await callPreference(page, "getContrastPreference")).toBe("system");
  expect(await callPreference(page, "getDensityPreference")).toBe("medium");
  expect(await callPreference(page, "getSeedColorPreference")).toBeNull();
  expect(await callPreference(page, "getHapticsPreference")).toBe(true);

  await callPreference(page, "setThemePreference", "dark");
  await callPreference(page, "setContrastPreference", "high");
  await callPreference(page, "setDensityPreference", "small");
  await callPreference(page, "setSeedColorPreference", "#CC8844");
  await callPreference(page, "setHapticsPreference", false);
  await page.reload();
  expect(await callPreference(page, "getHapticsPreference")).toBe(false);
  await page.getByRole("button", { name: "Preferences" }).click();
  await expect(page.getByRole("switch", { name: "Haptic feedback" })).not.toBeChecked();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-palette", "cc8844");
  await expect(page.locator('head link[href="/palettes/v1/cc8844.css"]')).toHaveCount(1);
  await callPreference(page, "setSeedColorPreference", null);
  await page.reload();
  await expect(page.locator("body[data-palette]")).toHaveCount(0);
  expect(
    (await context.cookies()).find((cookie) => cookie.name === "keycaplendar-seed_color"),
  ).toBeUndefined();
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
  await context.addCookies([{ name: "keycaplendar-haptics", value: "invalid", url: page.url() }]);
  expect(await callPreference(page, "getHapticsPreference")).toBe(true);
  expect((await context.cookies()).some((cookie) => cookie.name === "keycaplendar-haptics")).toBe(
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
  await expect(callPreference(page, "setSeedColorPreference", "#aabbccdd")).rejects.toThrow();
  await expect(callPreference(page, "setHapticsPreference", "false")).rejects.toThrow();
  expect(await callPreference(page, "getSeedColorPreference")).toBeNull();
  expect(await callPreference(page, "getThemePreference")).toBe("dark");
  expect(
    (await context.cookies()).find((cookie) => cookie.name === "keycaplendar-theme")?.value,
  ).toBe("dark");
});

test("seed edits preview immediately and save only the settled color", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const body = page.locator("body");
  const initialPrimary = await body.evaluate((element) =>
    getComputedStyle(element).getPropertyValue("--md-sys-color-primary"),
  );
  await page.getByRole("button", { name: "Preferences" }).click();
  await expect(page.getByRole("dialog", { name: "Preferences" })).toBeVisible();
  await page.getByRole("tab", { name: "Seed colour" }).click();
  const hex = page.getByRole("textbox", { name: "Hex colour" });

  await hex.fill("#cc8844");
  await expect
    .poll(() =>
      body.evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--md-sys-color-primary"),
      ),
    )
    .not.toBe(initialPrimary);
  await expect(page.locator('head link[href="/palettes/v1/cc8844.css"]')).toHaveCount(0);
  expect(
    (await context.cookies()).find((cookie) => cookie.name === "keycaplendar-seed_color"),
  ).toBeUndefined();
  await expect
    .poll(
      async () =>
        (await context.cookies()).find((cookie) => cookie.name === "keycaplendar-seed_color")
          ?.value,
      { timeout: 2_000 },
    )
    .toBe("%23cc8844");
  await expect
    .poll(() =>
      body.evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--md-sys-color-primary"),
      ),
    )
    .not.toBe(initialPrimary);
  await expect(page.locator('head link[href="/palettes/v1/cc8844.css"]')).toHaveCount(1);
});

signedInTest(
  "account preferences take precedence and updates preserve other fields",
  async ({ page, context, testUser, baseURL }) => {
    const local = getLocalSupabase();
    const client = createClient<Database>(local.url, local.publishableKey);
    const { data: session, error: signInError } = await client.auth.signInWithPassword(testUser);
    if (signInError) throw signInError;
    const userId = session.user.id;

    await context.addCookies([
      { name: "keycaplendar-theme", value: "light", url: baseURL },
      { name: "keycaplendar-contrast", value: "high", url: baseURL },
    ]);
    await page.goto("/");
    expect(await callPreference(page, "getThemePreference")).toBe("light");
    expect(await callPreference(page, "getContrastPreference")).toBe("high");
    expect(await callPreference(page, "getDensityPreference")).toBe("medium");

    await callPreference(page, "setThemePreference", "dark");
    await callPreference(page, "setContrastPreference", "standard");
    await callPreference(page, "setDensityPreference", "large");
    await callPreference(page, "setSeedColorPreference", "#123456");
    await callPreference(page, "setHapticsPreference", false);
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
      .select("theme, contrast, density, seed_color, haptics")
      .eq("user_id", userId)
      .single();
    if (error) throw error;
    expect(settings).toEqual({
      theme: "dark",
      contrast: "standard",
      density: "large",
      seed_color: "#123456",
      haptics: false,
    });
    await callPreference(page, "setSeedColorPreference", null);
    const reset = await client
      .from("user_settings")
      .select("seed_color")
      .eq("user_id", userId)
      .single()
      .throwOnError();
    expect(reset.data.seed_color).toBeNull();
    expect(
      (await context.cookies()).find((cookie) => cookie.name === "keycaplendar-density")?.value,
    ).toBe("large");

    await context.addCookies([
      { name: "keycaplendar-theme", value: "light", url: page.url() },
      { name: "keycaplendar-contrast", value: "high", url: page.url() },
      { name: "keycaplendar-density", value: "small", url: page.url() },
      { name: "keycaplendar-haptics", value: "true", url: page.url() },
    ]);
    await page.reload();
    expect(await callPreference(page, "getThemePreference")).toBe("dark");
    expect(await callPreference(page, "getContrastPreference")).toBe("standard");
    expect(await callPreference(page, "getDensityPreference")).toBe("large");
    expect(await callPreference(page, "getHapticsPreference")).toBe(false);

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
