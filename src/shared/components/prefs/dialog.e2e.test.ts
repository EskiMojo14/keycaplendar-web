import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { authenticationFixtures, createTest, expect, supabaseFixtures } from "#e2e/fixtures";
import { mockServerFn } from "#e2e/fixtures/msw";
import { serverFns } from "#e2e/fixtures/server-fns.gen";

import { PreferencesDialog } from "./dialog.e2e.model";

const test = createTest({ preferences: PreferencesDialog, snackbar: Snackbar });
const signedInTest = test.extend(authenticationFixtures).extend(supabaseFixtures);

test("a failed preference save restores the selection and shows an error", async ({
  page,
  preferences,
  snackbar,
  network,
  context,
}) => {
  const savedValues: Array<string> = [];
  network.use(
    mockServerFn(serverFns["src/shared/lib/preferences.ts"].setThemePreference, (value) => {
      savedValues.push(value);
      throw new Error("Preference unavailable");
    }),
  );
  await page.goto("/");
  await preferences.open();
  await preferences.option("Theme", "Dark").click();
  await expect(preferences.option("Theme", "System")).toHaveAttribute("aria-pressed", "true");
  await preferences.done.click();
  await expect(snackbar.getMessage("Couldn't save theme preference.")).toBeVisible();
  expect(savedValues).toEqual(["dark"]);
  await expect(context).not.toHaveCookie("keycaplendar-theme");
});

test("guests retain their preferences and discard invalid cookies", async ({
  page,
  preferences,
  context,
}) => {
  await page.goto("/");
  await preferences.open();
  await expect(preferences.option("Theme", "System")).toHaveAttribute("aria-pressed", "true");
  await expect(preferences.haptics).toBeChecked();
  await preferences.option("Theme", "Dark").click();
  await expect(context).toHaveCookie("keycaplendar-theme", "dark");
  await preferences.option("Contrast", "High").click();
  await expect(context).toHaveCookie("keycaplendar-contrast", "high");
  await preferences.option("Density", "Small").click();
  await expect(context).toHaveCookie("keycaplendar-density", "small");
  await preferences.haptics.click();
  await expect(context).toHaveCookie("keycaplendar-haptics", "false");
  await preferences.seedTab.click();
  await preferences.hexColour.fill("#cc8844");
  await expect(context).toHaveCookie("keycaplendar-seed_color", "%23cc8844");
  await page.reload();
  await preferences.open();
  await expect(preferences.option("Theme", "Dark")).toHaveAttribute("aria-pressed", "true");
  await expect(preferences.option("Contrast", "High")).toHaveAttribute("aria-pressed", "true");
  await expect(preferences.option("Density", "Small")).toHaveAttribute("aria-pressed", "true");
  await expect(preferences.haptics).not.toBeChecked();
  await preferences.seedTab.click();
  await expect(preferences.hexColour).toHaveValue("#CC8844");
  await preferences.presetColours.click();
  await preferences.restorePalette.click();
  await expect(context).not.toHaveCookie("keycaplendar-seed_color");

  await context.addCookies([
    { name: "keycaplendar-theme", value: "invalid", url: page.url() },
    { name: "keycaplendar-haptics", value: "invalid", url: page.url() },
  ]);
  await page.reload();
  await preferences.open();
  await expect(preferences.option("Theme", "System")).toHaveAttribute("aria-pressed", "true");
  await expect(preferences.haptics).toBeChecked();
  await expect(context).not.toHaveCookie("keycaplendar-theme");
  await expect(context).not.toHaveCookie("keycaplendar-haptics");
});

test("a seed edit is saved only after it settles", async ({ page, preferences, context }) => {
  await page.goto("/");
  await preferences.open();
  await preferences.seedTab.click();
  await preferences.hexColour.fill("#cc8844");
  await expect(context).not.toHaveCookie("keycaplendar-seed_color");
  await expect(context).toHaveCookie("keycaplendar-seed_color", "%23cc8844");
  await page.reload();
  await preferences.open();
  await preferences.seedTab.click();
  await expect(preferences.hexColour).toHaveValue("#CC8844");
});

signedInTest(
  "account preferences take precedence and preserve other fields",
  async ({ page, preferences, context, testUser, baseURL, supabase: client }) => {
    const { error: signInError } = await client.auth.signInWithPassword(testUser);
    if (signInError) throw signInError;
    await context.addCookies([
      { name: "keycaplendar-theme", value: "light", url: baseURL },
      { name: "keycaplendar-contrast", value: "high", url: baseURL },
    ]);
    await page.goto("/");
    await preferences.open();
    await expect(preferences.option("Theme", "Light")).toHaveAttribute("aria-pressed", "true");
    await preferences.option("Theme", "Dark").click();
    await expect(context).toHaveCookie("keycaplendar-theme", "dark");
    await preferences.option("Contrast", "Standard").click();
    await expect(context).toHaveCookie("keycaplendar-contrast", "standard");
    await preferences.option("Density", "Large").click();
    await expect(context).toHaveCookie("keycaplendar-density", "large");
    await preferences.haptics.click();
    await expect(context).toHaveCookie("keycaplendar-haptics", "false");
    await preferences.seedTab.click();
    await preferences.hexColour.fill("#123456");
    await expect(context).toHaveCookie("keycaplendar-seed_color", "%23123456");
    const { data: settings, error } = await client
      .from("user_settings")
      .select("theme, contrast, density, seed_color, haptics")
      .eq("user_id", testUser.id)
      .single();
    if (error) throw error;
    expect(settings).toEqual({
      theme: "dark",
      contrast: "standard",
      density: "large",
      seed_color: "#123456",
      haptics: false,
    });
    await context.addCookies([
      { name: "keycaplendar-theme", value: "light", url: page.url() },
      { name: "keycaplendar-contrast", value: "high", url: page.url() },
      { name: "keycaplendar-density", value: "small", url: page.url() },
      { name: "keycaplendar-haptics", value: "true", url: page.url() },
    ]);
    await page.reload();
    await preferences.open();
    await expect(preferences.option("Theme", "Dark")).toHaveAttribute("aria-pressed", "true");
    await expect(preferences.option("Contrast", "Standard")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(preferences.option("Density", "Large")).toHaveAttribute("aria-pressed", "true");
    await expect(preferences.haptics).not.toBeChecked();
    const { error: clearError } = await client
      .from("user_settings")
      .update({ theme: null })
      .eq("user_id", testUser.id);
    if (clearError) throw clearError;
    await page.reload();
    await preferences.open();
    await expect(preferences.option("Theme", "Light")).toHaveAttribute("aria-pressed", "true");
  },
);
