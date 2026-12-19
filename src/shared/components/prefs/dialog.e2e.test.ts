import * as crypto from "node:crypto";

import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { authenticationFixtures, createTest, expect, supabaseFixtures } from "#e2e/fixtures";
import { signInWithLocalEmail } from "#e2e/fixtures/local-sign-in";
import { mockServerFn } from "#e2e/fixtures/msw";
import { serverFns } from "#e2e/fixtures/server-fns.gen";

import { PreferencesDialog } from "./dialog.e2e.model";

const test = createTest({
  preferences: PreferencesDialog,
  snackbar: Snackbar,
  navigationBar: NavigationBar,
  appBar: AppBar,
});
const signedInTest = test.extend(authenticationFixtures).extend(supabaseFixtures);

test("navigation reuses preferences and a save refreshes the cache", async ({
  page,
  preferences,
  navigationBar,
  context,
}) => {
  let reads = 0;
  page.on("request", (request) => {
    if (
      new URL(request.url()).pathname ===
      serverFns["src/shared/lib/preferences.ts"].getPreferencesFn.url.slice(1)
    ) {
      reads++;
    }
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const initialReads = reads;
  await navigationBar.getLink("Statistics").click();
  await expect(page).toHaveURL("/statistics/summary");
  await page.waitForLoadState("networkidle");
  expect(reads).toBe(initialReads);

  await preferences.open();
  await preferences.option("Theme", "Dark").click();
  await expect(context).toHaveCookie("keycaplendar-theme", "dark");
  await expect.poll(() => reads).toBeGreaterThan(initialReads);
  await page.waitForLoadState("networkidle");
  const readsAfterSave = reads;
  await preferences.done.click();
  await navigationBar.getLink("Explore").click();
  await expect(page).toHaveURL("/");
  await page.waitForLoadState("networkidle");
  expect(reads).toBe(readsAfterSave);
  await preferences.open();
  await expect(preferences.option("Theme", "Dark")).toBePressed();
});

signedInTest(
  "switching accounts refreshes preferences in another tab",
  async ({ page, context, preferences, testUser, supabaseAdmin, testStack }) => {
    const email = `e2e-${crypto.randomUUID()}@example.com`;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: crypto.randomUUID(),
      email_confirm: true,
    });
    if (error) throw error;
    testStack.defer(async () => {
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(data.user.id);
      if (deleteError) throw deleteError;
    });
    const { error: settingsError } = await supabaseAdmin.from("user_settings").upsert([
      { user_id: testUser.id, theme: "dark" },
      { user_id: data.user.id, theme: "light" },
    ]);
    if (settingsError) throw settingsError;

    await page.goto("/");
    await preferences.open();
    await expect(preferences.option("Theme", "Dark")).toBePressed();
    await preferences.done.click();
    const otherPage = await context.newPage();
    await otherPage.goto("/");
    await otherPage.waitForLoadState("networkidle");
    await signInWithLocalEmail(page, email);
    const otherPreferences = new PreferencesDialog(otherPage);
    await otherPreferences.open();
    await expect(otherPreferences.option("Theme", "Light")).toBePressed();
    await otherPage.close();
  },
);

signedInTest(
  "signing out in another tab replaces account preferences with guest cookies",
  async ({ page, context, preferences, appBar, testUser, supabase: client, baseURL }) => {
    const { error: signInError } = await client.auth.signInWithPassword(testUser);
    if (signInError) throw signInError;
    const { error } = await client.from("user_settings").upsert({
      user_id: testUser.id,
      theme: "dark",
    });
    if (error) throw error;
    await context.addCookies([{ name: "keycaplendar-theme", value: "light", url: baseURL }]);
    await page.goto("/");
    await preferences.open();
    await expect(preferences.option("Theme", "Dark")).toBePressed();
    await preferences.done.click();

    const otherPage = await context.newPage();
    await otherPage.goto("/");
    await otherPage.waitForLoadState("networkidle");
    await appBar.accountButton.click();
    await appBar.signOut.click();
    const otherPreferences = new PreferencesDialog(otherPage);
    await otherPreferences.open();
    await expect(otherPreferences.option("Theme", "Light")).toBePressed();
    await otherPage.close();
  },
);

test("a failed preference save restores the selection and shows an error", async ({
  page,
  preferences,
  snackbar,
  network,
  context,
}) => {
  const savedValues: Array<string> = [];
  network.use(
    mockServerFn(serverFns["src/shared/lib/preferences.ts"].setThemePreferenceFn, (value) => {
      savedValues.push(value);
      throw new Error("Preference unavailable");
    }),
  );
  await page.goto("/");
  await preferences.open();
  await preferences.option("Theme", "Dark").click();
  await expect(preferences.option("Theme", "System")).toBePressed();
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
  await expect(preferences.option("Theme", "System")).toBePressed();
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
  await expect(preferences.option("Theme", "Dark")).toBePressed();
  await expect(preferences.option("Contrast", "High")).toBePressed();
  await expect(preferences.option("Density", "Small")).toBePressed();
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
  await expect(preferences.option("Theme", "System")).toBePressed();
  await expect(preferences.haptics).toBeChecked();
  await expect(context).not.toHaveCookie("keycaplendar-theme");
  await expect(context).not.toHaveCookie("keycaplendar-haptics");
});

test("a seed edit previews its palette before it is saved", async ({
  page,
  preferences,
  context,
}) => {
  await page.clock.install();
  await page.goto("/");
  const primary = () =>
    page.evaluate(() =>
      getComputedStyle(document.body).getPropertyValue("--md-sys-color-primary").trim(),
    );
  const defaultPrimary = await primary();
  await preferences.open();
  await preferences.seedTab.click();
  await expect(preferences.hexColour).toBeVisible();
  // Hold the debounced save, so only the preview can apply the colour.
  await page.clock.pauseAt(Date.now() + 60_000);
  await preferences.hexColour.fill("#cc8844");
  await page.clock.runFor(100);
  await expect(page.locator("body")).toHaveAttribute("data-palette", "cc8844");
  await expect.poll(primary).not.toBe(defaultPrimary);
  await expect(context).not.toHaveCookie("keycaplendar-seed_color");
  await page.clock.resume();
  await expect(context).toHaveCookie("keycaplendar-seed_color", "%23cc8844");
});

test("the default preset reveals its palette before it is saved", async ({
  page,
  preferences,
  context,
}) => {
  await page.clock.install();
  await page.goto("/");
  // Record the palette the reveal captures as its new state.
  await page.evaluate(() => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) =>
      start(async () => {
        if (typeof update === "function") await update();
        document.documentElement.dataset.revealedPalette = document.body.dataset.palette;
      });
  });
  await preferences.open();
  await preferences.seedTab.click();
  await preferences.presetColours.click();
  // Hold the debounced save, so only the preview can apply the colour.
  await page.clock.pauseAt(Date.now() + 60_000);
  await preferences.getPreset("teal").click();
  await expect(page.locator("html")).toHaveAttribute("data-revealed-palette", "009688");
  await expect(context).not.toHaveCookie("keycaplendar-seed_color");
  await page.clock.resume();
  await expect(context).toHaveCookie("keycaplendar-seed_color", "%23009688");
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

test("applying a set palette saves both colours and a manual seed clears the accent", async ({
  page,
  preferences,
  context,
}) => {
  await page.goto("/keysets/4RISZuuZy4k9O6467FHm/KAT%20Lich");
  await page.getByRole("button", { name: "Seed colour" }).click();
  await expect(context).toHaveCookie("keycaplendar-seed_color", "%23dfcde7");
  await expect(context).toHaveCookie("keycaplendar-accent_color", "%23eec06e");
  await page.reload();
  await preferences.open();
  await preferences.seedTab.click();
  await expect(preferences.hexColour).toHaveValue("#DFCDE7");
  await preferences.hexColour.fill("#123456");
  await expect(context).toHaveCookie("keycaplendar-seed_color", "%23123456");
  await expect(context).not.toHaveCookie("keycaplendar-accent_color");
});

signedInTest(
  "applying a set palette persists both colours to the account",
  async ({ page, context, testUser, supabase: client }) => {
    const { error: signInError } = await client.auth.signInWithPassword(testUser);
    if (signInError) throw signInError;
    await page.goto("/keysets/4RISZuuZy4k9O6467FHm/KAT%20Lich");
    await page.getByRole("button", { name: "Seed colour" }).click();
    await expect(context).toHaveCookie("keycaplendar-accent_color", "%23eec06e");
    const { data } = await client
      .from("user_settings")
      .select("seed_color, accent_color")
      .eq("user_id", testUser.id)
      .single()
      .throwOnError();
    expect(data).toEqual({ seed_color: "#dfcde7", accent_color: "#eec06e" });
    await page.reload();
    await expect(page.getByRole("heading", { name: "KAT Lich" })).toBeVisible();
  },
);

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
    await expect(preferences.option("Theme", "Light")).toBePressed();
    await preferences.option("Theme", "Dark").click();
    await expect(context).toHaveCookie("keycaplendar-theme", "dark");
    await preferences.option("Contrast", "Standard").click();
    await expect(context).toHaveCookie("keycaplendar-contrast", "standard");
    await preferences.option("Density", "Large").click();
    await expect(context).toHaveCookie("keycaplendar-density", "large");
    await preferences.option("View", "List").click();
    await expect(context).toHaveCookie("keycaplendar-view", "list");
    await preferences.haptics.click();
    await expect(context).toHaveCookie("keycaplendar-haptics", "false");
    await preferences.seedTab.click();
    await preferences.hexColour.fill("#123456");
    await expect(context).toHaveCookie("keycaplendar-seed_color", "%23123456");
    const { data: settings, error } = await client
      .from("user_settings")
      .select("theme, contrast, density, view, seed_color, haptics")
      .eq("user_id", testUser.id)
      .single();
    if (error) throw error;
    expect(settings).toEqual({
      theme: "dark",
      contrast: "standard",
      density: "large",
      view: "list",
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
    await expect(preferences.option("Theme", "Dark")).toBePressed();
    await expect(preferences.option("Contrast", "Standard")).toBePressed();
    await expect(preferences.option("Density", "Large")).toBePressed();
    await expect(preferences.haptics).not.toBeChecked();
    const { error: clearError } = await client
      .from("user_settings")
      .update({ theme: null })
      .eq("user_id", testUser.id);
    if (clearError) throw clearError;
    await page.reload();
    await preferences.open();
    await expect(preferences.option("Theme", "Light")).toBePressed();
  },
);
