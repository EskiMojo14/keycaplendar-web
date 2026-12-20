import * as crypto from "node:crypto";

import { EditKeysetPage } from "#/routes/_signed-in/manage/keysets/edit.$id.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
} from "#e2e/fixtures";

import * as copy from "./-copy";
import { MaterialsPage } from "./index.e2e.model";

const base = createTest({ materialsPage: MaterialsPage, editKeysetPage: EditKeysetPage });
const editorTest = base.extend(authenticationFixtures).extend(databaseFixtures);
const test = editorTest.extend(adminFixtures);

test("creates materials, retaining failed drafts", async ({ materialsPage, localDatabase }) => {
  const name = `Material ${crypto.randomUUID()}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.materials WHERE name = ${name}`;
  });

  await materialsPage.goto();
  const create = await materialsPage.openCreateDialog();
  await create.name.fill(`  ${name}  `);
  await create.submit.click();
  await expect(materialsPage.getEditButton(name)).toBeVisible();
  await expect(materialsPage.getItem(name).getByText(copy.usage(0, 0))).toBeVisible();
  const created = await localDatabase.sql<{ name: string }>`
    SELECT name FROM public.materials WHERE name = ${name}
  `;
  expect(created.rows).toEqual([{ name }]);

  await materialsPage.openCreateDialog();
  await create.name.fill(name);
  await create.submit.click();
  await expect(create.error).toHaveText(copy.createError);
  await expect(create.name).toHaveValue(name);
});

editorTest(
  "editors can create materials from the keyset editor",
  async ({ editKeysetPage, localDatabase, testUser }) => {
    const suffix = crypto.randomUUID();
    const material = `Material ${suffix}`;
    const profile = `Profile ${suffix}`;
    const designer = `Designer ${suffix}`;
    const keysetId = `material-${suffix}`;
    await using cleanup = new AsyncDisposableStack();
    cleanup.defer(async () => {
      await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
      await localDatabase.sql`DELETE FROM public.materials WHERE name = ${material}`;
      await localDatabase.sql`DELETE FROM public.designers WHERE username = ${designer}`;
      await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
      await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
    });
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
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

    await editKeysetPage.gotoKeyset(keysetId);
    await editKeysetPage.colourway.fill(`Draft ${suffix}`);
    await editKeysetPage.createMaterial.click();
    await editKeysetPage.createMaterialDialog.name.fill(material);
    await editKeysetPage.createMaterialDialog.submit.click();
    await expect(editKeysetPage.createMaterialDialog.root).toBeHidden();
    await expect(editKeysetPage.createMaterial).toBeFocused();
    const created = await localDatabase.sql<{ name: string }>`
      SELECT name FROM public.materials WHERE name = ${material}
    `;
    expect(created.rows).toEqual([{ name: material }]);

    await editKeysetPage.material.choose(material);
    await expect(editKeysetPage.material.combobox).toHaveValue(material);
    await expect(editKeysetPage.colourway).toHaveValue(`Draft ${suffix}`);
  },
);
