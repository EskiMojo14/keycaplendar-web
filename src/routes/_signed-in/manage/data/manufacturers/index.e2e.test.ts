import * as crypto from "node:crypto";

import * as rootCopy from "#/routes/-copy";
import { MaterialsPage } from "#/routes/_signed-in/manage/data/materials/index.e2e.model";
import { ManagePage } from "#/routes/_signed-in/manage/index.e2e.model";
import { StatisticsPage } from "#/routes/statistics/route.e2e.model";
import { StatusStatisticsPage } from "#/routes/statistics/status/index.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
  supabaseFixtures,
} from "#e2e/fixtures";

import { ManufacturersPage } from "./index.e2e.model";

const base = createTest({
  managePage: ManagePage,
  manufacturersPage: ManufacturersPage,
  materialsPage: MaterialsPage,
  navigationBar: NavigationBar,
  statisticsPage: StatisticsPage,
  statusPage: StatusStatisticsPage,
});
const signedInTest = base.extend(authenticationFixtures).extend(supabaseFixtures);
const editorTest = signedInTest.extend(databaseFixtures);
const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(adminFixtures);

signedInTest(
  "users without a catalogue role cannot open manufacturer management",
  async ({ page, manufacturersPage }) => {
    await manufacturersPage.goto({ expectTitle: false });
    await expect(page).toHaveURL("/");
  },
);

editorTest(
  "editors can create manufacturers",
  async ({ manufacturersPage, localDatabase, testUser }) => {
    const name = `Editor manufacturer ${crypto.randomUUID()}`;
    await using cleanup = new AsyncDisposableStack();
    cleanup.defer(async () => {
      await localDatabase.sql`DELETE FROM public.manufacturers WHERE name = ${name}`;
      await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
    });
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
    await manufacturersPage.goto();
    await manufacturersPage.createItem(name);
  },
);

test("creates, renames and deletes manufacturers, retaining failed drafts", async ({
  page,
  managePage,
  manufacturersPage,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Manufacturer ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.manufacturers WHERE name IN (${original}, ${renamed})`;
  });
  await managePage.goto();
  await managePage.dataLink.click();
  await manufacturersPage.tab.select();
  const create = await manufacturersPage.openCreateDialog();
  await create.name.fill(`  ${original}  `);
  await create.country.fill("gb");
  await create.submit.click();
  await expect(manufacturersPage.getEditButton(original)).toBeVisible();
  const created = await localDatabase.sql<{ country: string | null }>`
    SELECT country FROM public.manufacturers WHERE name = ${original}
  `;
  expect(created.rows).toEqual([{ country: "GB" }]);
  await expect(
    manufacturersPage.getItem(original).getByText("🇬🇧 0 keysets, 0 profiles"),
  ).toBeVisible();

  await manufacturersPage.openCreateDialog();
  await create.name.fill(original);
  await create.submit.click();
  await expect(create.error).toHaveText("Failed to create manufacturer");
  await expect(create.name).toHaveValue(original);
  await create.cancel.click();

  const edit = await manufacturersPage.openEditDialog(original);
  await expect(edit.country).toHaveValue("GB");
  await edit.name.fill(renamed);
  await edit.country.clear();
  await edit.submit.click();
  await expect(manufacturersPage.getDeleteButton(renamed)).toBeVisible();
  const updated = await localDatabase.sql<{ country: string | null }>`
    SELECT country FROM public.manufacturers WHERE name = ${renamed}
  `;
  expect(updated.rows).toEqual([{ country: null }]);
  await manufacturersPage.deleteItem(renamed);
  await expect(manufacturersPage.getText(renamed)).toHaveCount(0);
  await page.reload();
  await expect(manufacturersPage.getText(renamed)).toHaveCount(0);
});

test("renames referenced manufacturers and prevents deleting them", async ({
  page,
  manufacturersPage,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Manufacturer ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  const profile = `Profile ${suffix}`;
  const designer = `Designer ${suffix}`;
  const keysetId = `manufacturer-${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
    await localDatabase.sql`DELETE FROM public.manufacturers WHERE name IN (${original}, ${renamed})`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${designer}`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${designer})`;
  await localDatabase.sql`INSERT INTO public.manufacturers (name) VALUES (${original})`;
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: "Example",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      manufacturer: original,
      designers: [designer],
    },
  ]);

  await manufacturersPage.goto();
  await expect(manufacturersPage.getItem(original).getByText("1 keyset, 0 profiles")).toBeVisible();
  await expect(manufacturersPage.getDeleteButton(original)).toBeDisabled();
  const edit = await manufacturersPage.openEditDialog(original);
  await edit.name.fill(renamed);
  await edit.submit.click();
  await expect(manufacturersPage.getDeleteButton(renamed)).toBeDisabled();
  const linked = await localDatabase.sql<{ manufacturer: string }>`
    SELECT manufacturer FROM public.keysets WHERE id = ${keysetId}
  `;
  expect(linked.rows).toEqual([{ manufacturer: renamed }]);

  await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
  await page.reload();
  await expect(manufacturersPage.getDeleteButton(renamed)).toBeEnabled();
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: "Example",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      manufacturer: renamed,
      designers: [designer],
    },
  ]);
  await manufacturersPage.deleteItem(renamed);
  await expect(page.getByText(`Could not delete ${renamed}.`)).toBeVisible();
  await expect(manufacturersPage.getText(renamed)).toBeVisible();
});

test("profile defaults prevent deleting manufacturers and materials", async ({
  manufacturersPage,
  materialsPage,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const manufacturer = `Maker ${suffix}`;
  const material = `Material ${suffix}`;
  const profile = `Profile ${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
    await localDatabase.sql`DELETE FROM public.manufacturers WHERE name = ${manufacturer}`;
    await localDatabase.sql`DELETE FROM public.materials WHERE name = ${material}`;
  });
  await localDatabase.sql`INSERT INTO public.manufacturers (name) VALUES (${manufacturer})`;
  await localDatabase.sql`INSERT INTO public.materials (name) VALUES (${material})`;
  await localDatabase.sql`
    INSERT INTO public.profiles (name, default_manufacturer, default_material)
    VALUES (${profile}, ${manufacturer}, ${material})
  `;

  await manufacturersPage.goto();
  await manufacturersPage.search.fill(manufacturer);
  await expect(
    manufacturersPage.getItem(manufacturer).getByText("0 keysets, 1 profile"),
  ).toBeVisible();
  await expect(manufacturersPage.getDeleteButton(manufacturer)).toBeDisabled();

  await materialsPage.goto();
  await materialsPage.search.fill(material);
  await expect(materialsPage.getItem(material).getByText("0 keysets, 1 profile")).toBeVisible();
  await expect(materialsPage.getDeleteButton(material)).toBeDisabled();
});

test("renamed manufacturers show in filters that have already loaded", async ({
  managePage,
  manufacturersPage,
  navigationBar,
  statisticsPage,
  statusPage,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Manufacturer ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.manufacturers WHERE name IN (${original}, ${renamed})`;
  });
  await localDatabase.sql`INSERT INTO public.manufacturers (name) VALUES (${original})`;

  await statusPage.goto();
  await statusPage.openFilters();
  const { manufacturers } = statusPage.filterSheet;
  await manufacturers.search(suffix);
  await expect(manufacturers.getOption(original)).toBeVisible();
  await manufacturers.combobox.press("Escape");

  // Client navigations keep the loaded filter options.
  await navigationBar.getLink(rootCopy.navigation.manage).click();
  await managePage.dataLink.click();
  await manufacturersPage.tab.select();
  const edit = await manufacturersPage.openEditDialog(original);
  await edit.name.fill(renamed);
  await edit.submit.click();
  await expect(manufacturersPage.getEditButton(renamed)).toBeVisible();

  await navigationBar.getLink(rootCopy.navigation.statistics).click();
  await statisticsPage.getTab("status").click();
  await statusPage.openFilters();
  await manufacturers.search(suffix);
  await expect(manufacturers.getOption(renamed)).toBeVisible();
  await expect(manufacturers.getOption(original)).toHaveCount(0);
});
