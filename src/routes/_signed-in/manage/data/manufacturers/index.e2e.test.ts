import * as crypto from "node:crypto";

import {
  adminFixtures,
  authenticationFixtures,
  databaseFixtures,
  expect,
  seedKeysets,
  supabaseFixtures,
  test as base,
} from "#e2e/fixtures";

const signedInTest = base.extend(authenticationFixtures).extend(supabaseFixtures);
const editorTest = signedInTest.extend(databaseFixtures);
const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(adminFixtures);

signedInTest(
  "users without a catalogue role cannot open manufacturer management",
  async ({ page }) => {
    await page.goto("/manage/data/manufacturers");
    await expect(page).toHaveURL("/");
  },
);

editorTest("editors can create manufacturers", async ({ page, localDatabase, testUser }) => {
  const name = `Editor manufacturer ${crypto.randomUUID()}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.manufacturers WHERE name = ${name}`;
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  await page.goto("/manage/data/manufacturers");
  await page.getByRole("button", { name: "Create manufacturer" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Create manufacturer" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(name);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("button", { name: `Edit ${name}` })).toBeVisible();
});

test("creates, renames and deletes manufacturers, retaining failed drafts", async ({
  page,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Manufacturer ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.manufacturers WHERE name IN (${original}, ${renamed})`;
  });
  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Data management" })
    .getByRole("link", { name: "Manufacturers" })
    .click();
  await page.getByRole("button", { name: "Create manufacturer" }).click();
  const create = page.getByRole("alertdialog", { name: "Create manufacturer" });
  await create.getByRole("textbox", { name: "Name" }).fill(`  ${original}  `);
  await create.getByRole("textbox", { name: "Country code" }).fill("gb");
  await create.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("button", { name: `Edit ${original}` })).toBeVisible();
  const created = await localDatabase.sql<{ country: string | null }>`
    SELECT country FROM public.manufacturers WHERE name = ${original}
  `;
  expect(created.rows).toEqual([{ country: "GB" }]);
  const row = page.getByRole("listitem").filter({
    has: page.getByRole("button", { name: `Edit ${original}` }),
  });
  await expect(row.getByText("🇬🇧 0 keysets, 0 profiles")).toBeVisible();

  await page.getByRole("button", { name: "Create manufacturer" }).click();
  await create.getByRole("textbox", { name: "Name" }).fill(original);
  await create.getByRole("button", { name: "Create", exact: true }).click();
  await expect(create.getByRole("alert")).toHaveText("Failed to create manufacturer");
  await expect(create.getByRole("textbox", { name: "Name" })).toHaveValue(original);
  await create.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const edit = page.getByRole("alertdialog", { name: "Edit manufacturer" });
  await expect(edit.getByRole("textbox", { name: "Country code" })).toHaveValue("GB");
  await edit.getByRole("textbox", { name: "Name" }).fill(renamed);
  await edit.getByRole("textbox", { name: "Country code" }).clear();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeVisible();
  const updated = await localDatabase.sql<{ country: string | null }>`
    SELECT country FROM public.manufacturers WHERE name = ${renamed}
  `;
  expect(updated.rows).toEqual([{ country: null }]);
  await page.getByRole("button", { name: `Delete ${renamed}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(renamed, { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(renamed, { exact: true })).toHaveCount(0);
});

test("renames referenced manufacturers and prevents deleting them", async ({
  page,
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

  await page.goto("/manage/data/manufacturers");
  const row = page.getByRole("listitem").filter({
    has: page.getByRole("button", { name: `Edit ${original}` }),
  });
  await expect(row.getByText("1 keyset, 0 profiles")).toBeVisible();
  await expect(page.getByRole("button", { name: `Delete ${original}` })).toBeDisabled();
  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const edit = page.getByRole("alertdialog", { name: "Edit manufacturer" });
  await edit.getByRole("textbox", { name: "Name" }).fill(renamed);
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeDisabled();
  const linked = await localDatabase.sql<{ manufacturer: string }>`
    SELECT manufacturer FROM public.keysets WHERE id = ${keysetId}
  `;
  expect(linked.rows).toEqual([{ manufacturer: renamed }]);

  await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
  await page.reload();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeEnabled();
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
  await page.getByRole("button", { name: `Delete ${renamed}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(`Could not delete ${renamed}.`)).toBeVisible();
  await expect(page.getByText(renamed, { exact: true })).toBeVisible();
});

test("profile defaults prevent deleting manufacturers and materials", async ({
  page,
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

  await page.goto("/manage/data/manufacturers");
  await page.getByRole("searchbox", { name: "Search manufacturers" }).fill(manufacturer);
  const makerRow = page.getByRole("listitem").filter({ hasText: manufacturer });
  await expect(makerRow.getByText("0 keysets, 1 profile")).toBeVisible();
  await expect(makerRow.getByRole("button", { name: `Delete ${manufacturer}` })).toBeDisabled();

  await page.goto("/manage/data/materials");
  await page.getByRole("searchbox", { name: "Search materials" }).fill(material);
  const materialRow = page.getByRole("listitem").filter({ hasText: material });
  await expect(materialRow.getByText("0 keysets, 1 profile")).toBeVisible();
  await expect(materialRow.getByRole("button", { name: `Delete ${material}` })).toBeDisabled();
});
