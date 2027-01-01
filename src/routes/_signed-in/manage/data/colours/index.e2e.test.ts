import * as crypto from "node:crypto";

import { http, HttpResponse } from "msw";

import { KeysetDetailPages } from "#/routes/(keysets)/keysets/$id.{-$displayName}.e2e.model";
import { ManagePage } from "#/routes/_signed-in/manage/index.e2e.model";
import * as requirementCopy from "#/shared/components/field-requirements/copy";
import { joinRequirementText } from "#/shared/components/field-requirements/requirement-text";
import { PreferencesDialog } from "#/shared/components/prefs/dialog.e2e.model";
import { uploadColourHexLookup } from "#/shared/lib/colour-codes/hex-lookup.server";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
  supabaseFixtures,
} from "#e2e/fixtures";

import * as copy from "./-copy";
import { ColoursPage } from "./index.e2e.model";

const test = createTest({
  coloursPage: ColoursPage,
  keysetDetailPages: KeysetDetailPages,
  managePage: ManagePage,
  preferences: PreferencesDialog,
})
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

/**
 * A system only the lookup test uses. Concurrent runs share it and the stored
 * lookup, so both stay the same between runs and are left in place.
 */
const lookupSystem = "E2E colour chart";

test("manages colour systems and colours while preserving keyset links until deletion", async ({
  localDatabase,
  coloursPage,
  keysetDetailPages,
  managePage,
}) => {
  const suffix = crypto.randomUUID();
  const system = `System ${suffix}`;
  const renamedSystem = `Renamed ${suffix}`;
  const code = `Blue ${suffix}`;
  const renamedCode = `Cyan ${suffix}`;
  const profile = `Profile ${suffix}`;
  const designer = `Designer ${suffix}`;
  const keysetId = `colour-${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
    await localDatabase.sql`DELETE FROM public.color_systems WHERE name IN (${system}, ${renamedSystem})`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${designer}`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${designer})`;
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: "Example",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      designers: [designer],
    },
  ]);

  await managePage.goto();
  await managePage.dataLink.click();
  await coloursPage.tab.select();
  await expect(coloursPage.getEditSystemButton("Generic")).toBeDisabled();
  await expect(coloursPage.getDeleteSystemButton("Generic")).toBeDisabled();
  await coloursPage.search.fill(suffix);
  const createSystem = await coloursPage.openCreateSystemDialog();
  await expect(createSystem.root.getByRole("switch")).toHaveCount(0);
  await createSystem.name.fill(`  ${system}  `);
  await createSystem.submit.click();
  await expect(coloursPage.getEditSystemButton(system)).toBeVisible();

  const createColour = await coloursPage.openCreateColourDialog();
  await createColour.system.choose(system);
  await createColour.code.fill(code);
  await createColour.hex.fill("ggg");
  await createColour.submit.click();
  await expect(
    createColour.root.getByText("Enter a three- or six-digit hex colour, such as abc or ff0000"),
  ).toBeVisible();
  await createColour.picker.fill("#123456");
  await expect(createColour.hex).toHaveValue("123456");
  await createColour.hex.fill("ABCDEF");
  await expect(createColour.hex).toHaveValue("ABCDEF");
  await createColour.allowCopy.check();
  await createColour.submit.click();
  await expect(coloursPage.getEditColourButton(system, code)).toBeVisible();
  await expect(coloursPage.getSystemTab(system)).toBeVisible();
  await localDatabase.sql`INSERT INTO public.keyset_colors (keyset_id, system_name, color_code)
    VALUES (${keysetId}, ${system}, ${code})`;

  const detailPage = keysetDetailPages.getKeyset({
    id: keysetId,
    profile,
    colorway: "Example",
    revision: null,
  });
  await detailPage.goto();
  await expect(detailPage.getCopyHexButton("#abcdef")).toBeVisible();
  await coloursPage.goto();
  await coloursPage.search.fill(suffix);

  await coloursPage.getEditSystemButton(system).click();
  const editSystem = coloursPage.editSystemDialog;
  await editSystem.name.fill(renamedSystem);
  await editSystem.submit.click();
  await expect(coloursPage.getEditColourButton(renamedSystem, code)).toBeVisible();
  await coloursPage.getEditColourButton(renamedSystem, code).click();
  const editColour = coloursPage.editColourDialog;
  await expect(editColour.hex).toHaveValue("abcdef");
  await expect(editColour.allowCopy).toBeChecked();
  await editColour.code.fill(renamedCode);
  await editColour.hex.clear();
  await editColour.submit.click();
  await expect(coloursPage.getDeleteColourButton(renamedSystem, renamedCode)).toBeVisible();
  const linked = await localDatabase.sql<{ system_name: string; color_code: string }>`
    SELECT system_name, color_code FROM public.keyset_colors WHERE keyset_id = ${keysetId}
  `;
  expect(linked.rows).toEqual([{ system_name: renamedSystem, color_code: renamedCode }]);

  await coloursPage.getDeleteColourButton(renamedSystem, renamedCode).click();
  const confirm = coloursPage.getDeleteColourDialog(renamedSystem, renamedCode);
  await expect(confirm.root.getByText(/associations with keysets will be removed/)).toBeVisible();
  await confirm.submit.click();
  await expect(coloursPage.getDeleteColourButton(renamedSystem, renamedCode)).toHaveCount(0);
  const links =
    await localDatabase.sql`SELECT 1 FROM public.keyset_colors WHERE keyset_id = ${keysetId}`;
  const keysets = await localDatabase.sql`SELECT 1 FROM public.keysets WHERE id = ${keysetId}`;
  expect(links.rowCount).toBe(0);
  expect(keysets.rowCount).toBe(1);

  await coloursPage.getDeleteSystemButton(renamedSystem).click();
  const confirmSystem = coloursPage.getDeleteSystemDialog(renamedSystem);
  await expect(confirmSystem.root.getByText(/All its colours/)).toBeVisible();
  await confirmSystem.submit.click();
  await expect(coloursPage.getEditSystemButton(renamedSystem)).toHaveCount(0);
});

test("opens both creation dialogs from the phone FAB menu", async ({
  page,
  network,
  coloursPage,
  managePage,
}) => {
  network.use(
    http.get("*/rest/v1/color_systems", () =>
      HttpResponse.json([
        { name: "Generic", is_generic: true, created_at: "2026-01-01T00:00:00Z" },
      ]),
    ),
    http.get("*/rest/v1/colors", () => HttpResponse.json([])),
  );
  await page.setViewportSize({ width: 375, height: 667 });
  await managePage.goto();
  await managePage.dataLink.click();
  await coloursPage.tab.select();
  await coloursPage.createMenu.focus();
  await page.keyboard.press("Enter");
  await coloursPage.createSystemItem.click();
  const systemDialog = coloursPage.createSystemDialog;
  await expect(systemDialog.root).toBeVisible();
  await systemDialog.cancel.click();
  await coloursPage.createMenu.click();
  await coloursPage.createColourItem.click();
  await expect(coloursPage.createColourDialog.root).toBeVisible();
});

test("closes edit dialogs when leaving the colours page", async ({
  page,
  network,
  coloursPage,
  managePage,
}) => {
  const created_at = "2026-01-01T00:00:00Z";
  network.use(
    http.get("*/rest/v1/color_systems", () =>
      HttpResponse.json([{ name: "Example", is_generic: false, created_at }]),
    ),
    http.get("*/rest/v1/colors", () =>
      HttpResponse.json([{ system_name: "Example", code: "Blue", hex: "#123456", created_at }]),
    ),
  );
  await managePage.goto();
  await managePage.dataLink.click();
  await coloursPage.tab.select();

  await coloursPage.getEditSystemButton("Example").click();
  await expect(coloursPage.editSystemDialog.name).toHaveValue("Example");
  await page.goBack();
  // Wait for the colours page to be left before returning to it.
  await expect(coloursPage.anyDialog).toHaveCount(0);
  await page.goForward();
  await expect(coloursPage.anyDialog).toHaveCount(0);

  await coloursPage.getEditColourButton("Example", "Blue").click();
  await expect(coloursPage.editColourDialog.code).toHaveValue("Blue");
  await page.goBack();
  // Wait for the colours page to be left before returning to it.
  await expect(coloursPage.anyDialog).toHaveCount(0);
  await page.goForward();
  await expect(coloursPage.anyDialog).toHaveCount(0);
});

test("paginates colour system tabs independently and filters their contents", async ({
  page,
  network,
  coloursPage,
  managePage,
}) => {
  const created_at = "2026-01-01T00:00:00Z";
  const systems = ["First", "Second"].map((name) => ({ name, is_generic: false, created_at }));
  const colours = [
    ...Array.from({ length: 49 }, (_, index) => ({
      system_name: "First",
      code: `Colour ${String(index).padStart(2, "0")}`,
      hex: null,
      created_at,
    })),
    ...Array.from({ length: 49 }, (_, index) => ({
      system_name: "Second",
      code: `Second colour ${String(index).padStart(2, "0")}`,
      hex: "#123456",
      created_at,
    })),
  ];
  network.use(
    http.get("*/rest/v1/color_systems", () => HttpResponse.json(systems)),
    http.get("*/rest/v1/colors", () => HttpResponse.json(colours)),
  );
  await page.addInitScript(() => {
    Object.defineProperty(window, "IntersectionObserver", { value: undefined });
  });
  await managePage.goto();
  await managePage.dataLink.click();
  await coloursPage.tab.select();
  await expect(coloursPage.systemsHeading).toBeVisible();
  await expect(coloursPage.coloursHeading).toBeVisible();
  const firstGroup = coloursPage.getSystemPanel("First");
  await expect(firstGroup).toBeVisible();
  await expect(firstGroup.getByText("Colour 48", { exact: true })).toHaveCount(0);
  await firstGroup.getByRole("button", { name: "Load more results" }).click();
  await expect(firstGroup.getByText("Colour 48", { exact: true })).toBeVisible();

  await coloursPage.getSystemTab("Second").click();
  const secondGroup = coloursPage.getSystemPanel("Second");
  await expect(secondGroup.getByText("Second colour 00", { exact: true })).toBeVisible();
  await expect(secondGroup.getByText("Second colour 48", { exact: true })).toHaveCount(0);
  await secondGroup.getByRole("button", { name: "Load more results" }).click();
  await expect(secondGroup.getByText("Second colour 48", { exact: true })).toBeVisible();

  await coloursPage.getSystemTab("First").click();
  await expect(firstGroup.getByText("Colour 48", { exact: true })).toBeVisible();
  await coloursPage.search.fill("Second colour 48");
  await expect(coloursPage.getSystemTab("First")).toHaveCount(0);
  await expect(secondGroup.getByText("Second colour 48", { exact: true })).toBeVisible();
});

test("fills the hex of a new colour from the stored lookup", async ({
  localDatabase,
  supabaseAdmin,
  coloursPage,
  managePage,
}) => {
  await localDatabase.sql`INSERT INTO public.color_systems (name) VALUES (${lookupSystem})
    ON CONFLICT DO NOTHING`;
  await uploadColourHexLookup(supabaseAdmin, { [lookupSystem]: { "AB 12": "#f6f1e7" } });

  await managePage.goto();
  await managePage.dataLink.click();
  await coloursPage.tab.select();
  const dialog = await coloursPage.openCreateColourDialog();
  await dialog.system.choose(lookupSystem);
  await dialog.code.fill("ab12");
  await dialog.code.blur();
  await expect(dialog.hex).toHaveValue("f6f1e7");
  await expect(dialog.hex).toHaveAccessibleDescription(
    joinRequirementText(requirementCopy.optional, copy.hexSuggestedHint(lookupSystem)),
  );

  await dialog.hex.fill("#123456");
  await dialog.code.fill("Unknown");
  await dialog.code.blur();
  await expect(dialog.hex).toHaveValue("123456");
});

test("saves colour codes in their system's standard form", async ({
  localDatabase,
  coloursPage,
  managePage,
}) => {
  // Pantone accepts any three- to five-digit number before its suffix, so a random one avoids
  // concurrent runs. Real Pantone numbers stop well below 20000.
  const number = String(crypto.randomInt(20_000, 100_000));
  const code = `${number} C`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.colors
      WHERE system_name = 'Pantone' AND code = ${code}`;
  });

  await managePage.goto();
  await managePage.dataLink.click();
  await coloursPage.tab.select();
  await coloursPage.search.fill(number);
  const dialog = await coloursPage.openCreateColourDialog();
  await dialog.system.choose("Pantone");
  await expect(dialog.code).toHaveAccessibleDescription(copy.codeHint("100 C"));
  await dialog.code.fill(number);
  await dialog.submit.click();
  await expect(dialog.root.getByText(copy.invalidCode("Pantone", "100 C"))).toBeVisible();

  await dialog.code.fill(`pms ${number}c`);
  await dialog.code.blur();
  await expect(dialog.code).toHaveValue(code);
  await dialog.submit.click();
  await expect(coloursPage.getEditColourButton("Pantone", code)).toBeVisible();
  const saved = await localDatabase.sql<{ code: string }>`
    SELECT code FROM public.colors WHERE system_name = 'Pantone' AND code ILIKE ${`%${number}%`}
  `;
  expect(saved.rows).toEqual([{ code }]);
});

test("changing the colour style again keeps the colours below the fold in place", async ({
  coloursPage,
  page,
  preferences,
  supabaseAdmin,
  testStack,
}) => {
  const system = `Styles ${crypto.randomUUID()}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("color_systems").delete().eq("name", system).throwOnError();
  });
  await supabaseAdmin.from("color_systems").insert({ name: system }).throwOnError();
  // Enough colours to scroll, sharing a few palettes. The last palette is only used below the fold.
  const hexes = ["#b3261e", "#386a20", "#415f91"];
  await supabaseAdmin
    .from("colors")
    .insert(
      Array.from({ length: 36 }, (_, index) => ({
        system_name: system,
        code: `Colour ${index}`,
        hex: hexes[index % hexes.length],
      })),
    )
    .throwOnError();
  await coloursPage.goto();
  await coloursPage.search.fill(system);
  const colours = coloursPage.getColours(system);
  await expect(colours).toHaveCount(36);
  await expect(colours.last()).not.toBeInViewport();
  // Record whether each reveal captures the list, rather than a loading fallback.
  await colours.last().evaluate((colour) => {
    const start = document.startViewTransition.bind(document);
    document.startViewTransition = (update) =>
      start(async () => {
        if (typeof update === "function") await update();
        document.documentElement.dataset.revealedList = `${document.body.dataset.palette}: ${colour.checkVisibility()}`;
      });
  });

  await preferences.open();
  await preferences.option("Colour style", "Vibrant").click();
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-revealed-list", "009688.ffab91.vibrant: true");
  await expect(root).not.toHaveAttribute("data-seed-colour-transition");
  await preferences.option("Colour style", "Expressive").click();
  await expect(root).toHaveAttribute("data-revealed-list", "009688.ffab91.expressive: true");
});
