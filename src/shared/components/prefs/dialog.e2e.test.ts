import * as crypto from "node:crypto";

import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { code } from "#/utils";
import {
  authenticationFixtures,
  createTest,
  expect,
  seedOwnKeyset,
  supabaseFixtures,
} from "#e2e/fixtures";
import { signInWithLocalEmail } from "#e2e/fixtures/local-sign-in";
import { mockServerFn } from "#e2e/fixtures/msw";
import { serverFns } from "#e2e/fixtures/server-fns.gen";
import type { AppSupabaseClient } from "#types/supabase";

import * as copy from "./copy";
import { PreferencesDialog } from "./dialog.e2e.model";

const test = createTest({
  preferences: PreferencesDialog,
  snackbar: Snackbar,
  navigationBar: NavigationBar,
  appBar: AppBar,
});
const catalogueTest = test.extend(supabaseFixtures);
const signedInTest = test.extend(authenticationFixtures).extend(supabaseFixtures);

/** Seeds a keyset with primary and accent colours in a colour system of its own. */
async function seedPaletteKeyset({
  admin,
  testStack,
}: {
  admin: AppSupabaseClient;
  testStack: AsyncDisposableStack;
}) {
  const system = `Palette ${crypto.randomUUID()}`;
  testStack.defer(async () => {
    await admin.from("color_systems").delete().eq("name", system).throwOnError();
  });
  await admin.from("color_systems").insert({ name: system }).throwOnError();
  await admin
    .from("colors")
    .insert([
      { system_name: system, code: "Primary", hex: "#dfcde7" },
      { system_name: system, code: "Accent", hex: "#eec06e" },
    ])
    .throwOnError();
  const keyset = await seedOwnKeyset({ admin, testStack });
  await admin
    .from("keyset_colors")
    .insert([
      // Bulk inserts send null for fields a row leaves out, so each row sets both flags.
      {
        keyset_id: keyset.id,
        system_name: system,
        color_code: "Primary",
        is_primary: true,
        is_accent: false,
      },
      {
        keyset_id: keyset.id,
        system_name: system,
        color_code: "Accent",
        is_primary: false,
        is_accent: true,
      },
    ])
    .throwOnError();
  return keyset;
}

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
  await preferences.option("Theme", "Dark").click();
  await expect(context).toHaveCookie("keycaplendar-theme", "dark");
  await preferences.option("Contrast", "High").click();
  await expect(context).toHaveCookie("keycaplendar-contrast", "high");
  await preferences.generalTab.click();
  await expect(preferences.haptics).toBeChecked();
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
  await preferences.generalTab.click();
  await expect(preferences.option("Density", "Small")).toBePressed();
  await expect(preferences.haptics).not.toBeChecked();
  await preferences.seedTab.click();
  await expect(preferences.hexColour).toHaveValue("CC8844");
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
  await preferences.generalTab.click();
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
  // The presets' colours load with the picker, not with the page.
  await expect(preferences.getPreset("teal")).toHaveCSS(
    "--md-comp-icon-button-container-color",
    /^light-dark\(/,
  );
  // Hold the debounced save, so only the preview can apply the colour.
  await page.clock.pauseAt(Date.now() + 60_000);
  await preferences.getPreset("teal").click();
  await expect(page.locator("html")).toHaveAttribute("data-revealed-palette", "009688");
  await expect(context).not.toHaveCookie("keycaplendar-seed_color");
  await page.clock.resume();
  await expect(context).toHaveCookie("keycaplendar-seed_color", "%23009688");
});

test("a press during a reveal reaches the control under it and keeps the dialog open", async ({
  page,
  preferences,
}) => {
  await page.goto("/");
  await preferences.open();
  // Hold the reveal open, so that it only ends if the press ends it.
  await page.addStyleTag({
    content: code.css`
      :root { --md-sys-motion-spring-default-spatial-duration: 1000s !important; }
    `,
  });
  await preferences.option("Contrast", "High").click();
  await expect(page.locator("html")).toHaveAttribute("data-seed-colour-transition");
  await expect(preferences.option("Contrast", "High")).toBePressed();
  const medium = await preferences.option("Contrast", "Medium").boundingBox();
  if (!medium) throw new Error("The Medium contrast option is not visible.");
  // A locator would wait for the reveal to stop covering the option.
  await page.mouse.click(medium.x + medium.width / 2, medium.y + medium.height / 2);
  await expect(preferences.option("Contrast", "Medium")).toBePressed();
});

for (const control of ["hexColour", "hueSlider"] as const) {
  test(`a press during a reveal focuses the control under it: ${control}`, async ({
    page,
    preferences,
  }) => {
    await page.goto("/");
    await preferences.open();
    await preferences.seedTab.click();
    await expect(preferences.hueSlider).not.toHaveValue("180");
    // Hold the reveal open, without slowing the dialog's other transitions.
    await page.addStyleTag({
      content: code.css`
        :root[data-seed-colour-transition] {
          --md-sys-motion-spring-default-spatial-duration: 1000s !important;
        }
      `,
    });
    await preferences.presetColours.click();
    await preferences.getPreset("teal").click();
    await expect(page.locator("html")).toHaveAttribute("data-seed-colour-transition");
    // Close the presets, which cover the other controls.
    await page.keyboard.press("Escape");
    const bounds = await preferences[control].boundingBox();
    if (!bounds) throw new Error("The control is not visible.");
    await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await expect(preferences[control]).toBeFocused();
    if (control === "hueSlider") await expect(preferences.hueSlider).toHaveValue("180");
  });
}

catalogueTest(
  "a colour style restyles the site and a set's palette together, and is kept on reload",
  async ({ page, preferences, context, supabaseAdmin, testStack }) => {
    const keyset = await seedPaletteKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/keysets/${keyset.id}`);
    // Record whether the reveal captures both palettes with their stylesheets already applied.
    await page.evaluate(() => {
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (update) =>
        start(async () => {
          if (typeof update === "function") await update();
          const [site, set] = [
            document.body,
            document.querySelector('body [data-palette$=".vibrant"]'),
          ].map(
            (element) =>
              element &&
              getComputedStyle(element).getPropertyValue("--md-sys-color-primary").trim(),
          );
          document.documentElement.dataset.revealed = String(!!site && !!set && site !== set);
        });
    });
    await preferences.open();
    await expect(preferences.option("Colour style", "Tonal")).toBePressed();
    // Hovering a style loads its palettes before it is chosen.
    const sitePreload = page.waitForRequest("**/palettes/v4/vibrant/009688/ffab91.css");
    const setPreload = page.waitForRequest("**/palettes/v4/vibrant/preserved/dfcde7/eec06e.css");
    await preferences.option("Colour style", "Vibrant").hover();
    await sitePreload;
    await setPreload;
    await preferences.option("Colour style", "Vibrant").click();
    await expect(page.locator("html")).toHaveAttribute("data-revealed", "true");
    await expect(preferences.option("Colour style", "Vibrant")).toBePressed();
    await expect(context).toHaveCookie("keycaplendar-color_style", "vibrant");
    const setPalette = page.locator('[data-palette="dfcde7.eec06e.preserved.vibrant"]');
    await expect(page.locator("body")).toHaveAttribute("data-palette", "009688.ffab91.vibrant");
    await expect(setPalette.first()).toBeAttached();

    const response = await page.reload();
    const html = (await response?.text()) ?? "";
    expect(html).toContain('href="/palettes/v4/vibrant/009688/ffab91.css"');
    expect(html).toContain('href="/palettes/v4/vibrant/preserved/dfcde7/eec06e.css"');
    expect(html).not.toContain("/palettes/v4/tonal/");
    await expect(page.locator("body")).toHaveAttribute("data-palette", "009688.ffab91.vibrant");

    await preferences.open();
    await preferences.option("Colour style", "Tonal").click();
    await expect(page.locator("body")).not.toHaveAttribute("data-palette");
    await expect(context).toHaveCookie("keycaplendar-color_style", "tonal");
  },
);

test("a colour style that cannot load leaves the current one in place", async ({
  page,
  preferences,
  snackbar,
  context,
}) => {
  await page.route("**/palettes/v4/neutral/**", (route) => route.abort());
  await page.goto("/");
  await preferences.open();
  await preferences.option("Colour style", "Neutral").click();
  await expect(preferences.option("Colour style", "Tonal")).toBePressed();
  await preferences.done.click();
  await expect(snackbar.getMessage(copy.applyStyleError)).toBeVisible();
  await expect(context).not.toHaveCookie("keycaplendar-color_style");
});

catalogueTest(
  "applying a set palette saves both colours and a manual seed clears the accent",
  async ({ page, preferences, context, supabaseAdmin, testStack }) => {
    const keyset = await seedPaletteKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/keysets/${keyset.id}`);
    await page.getByRole("button", { name: "Seed colour" }).click();
    await expect(context).toHaveCookie("keycaplendar-seed_color", "%23dfcde7");
    await expect(context).toHaveCookie("keycaplendar-accent_color", "%23eec06e");
    await expect(context).toHaveCookie("keycaplendar-preserve_primary_chroma", "true");
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-palette", "dfcde7.eec06e.preserved");
    await preferences.open();
    await preferences.seedTab.click();
    await expect(preferences.hexColour).toHaveValue("DFCDE7");
    await preferences.hexColour.fill("#123456");
    await expect(context).toHaveCookie("keycaplendar-seed_color", "%23123456");
    await expect(context).not.toHaveCookie("keycaplendar-accent_color");
    await expect(context).not.toHaveCookie("keycaplendar-preserve_primary_chroma");
  },
);

signedInTest(
  "applying a set palette persists both colours to the account",
  async ({ page, context, testUser, supabase: client, supabaseAdmin, testStack }) => {
    const keyset = await seedPaletteKeyset({ admin: supabaseAdmin, testStack });
    const { error: signInError } = await client.auth.signInWithPassword(testUser);
    if (signInError) throw signInError;
    await page.goto(`/keysets/${keyset.id}`);
    await page.getByRole("button", { name: "Seed colour" }).click();
    await expect(context).toHaveCookie("keycaplendar-accent_color", "%23eec06e");
    const { data } = await client
      .from("user_settings")
      .select("seed_color, accent_color, preserve_primary_chroma")
      .eq("user_id", testUser.id)
      .single()
      .throwOnError();
    expect(data).toEqual({
      seed_color: "#dfcde7",
      accent_color: "#eec06e",
      preserve_primary_chroma: true,
    });
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-palette", "dfcde7.eec06e.preserved");
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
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
    await preferences.option("Colour style", "Neutral").click();
    await expect(context).toHaveCookie("keycaplendar-color_style", "neutral");
    await preferences.generalTab.click();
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
      .select("theme, contrast, color_style, density, view, seed_color, haptics")
      .eq("user_id", testUser.id)
      .single();
    if (error) throw error;
    expect(settings).toEqual({
      theme: "dark",
      contrast: "standard",
      color_style: "neutral",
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
    await expect(preferences.option("Colour style", "Neutral")).toBePressed();
    await preferences.generalTab.click();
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
