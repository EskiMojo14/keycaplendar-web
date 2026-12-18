import * as crypto from "node:crypto";

import { ManageBack } from "#/routes/_signed-in/manage/-components/back/index.e2e.model";
import { UsersPage } from "#/routes/_signed-in/manage/_admin/users/index.e2e.model";
import { ManagePage } from "#/routes/_signed-in/manage/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedKeysets,
  supabaseFixtures,
} from "#e2e/fixtures";

import { DesignersPage } from "./index.e2e.model";

const base = createTest({
  designersPage: DesignersPage,
  manageBack: ManageBack,
  managePage: ManagePage,
  usersPage: UsersPage,
});
const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(adminFixtures);
const signedInTest = base.extend(authenticationFixtures).extend(supabaseFixtures);
const editorTest = signedInTest.extend(databaseFixtures);

signedInTest(
  "users without a catalogue role cannot read deletion eligibility or open designer management",
  async ({ page, supabase, testUser, designersPage }) => {
    const anonymous = await supabase.rpc("designer_management_list");
    expect(anonymous.error).not.toBeNull();
    const signIn = await supabase.auth.signInWithPassword(testUser);
    expect(signIn.error).toBeNull();
    const ordinary = await supabase.rpc("designer_management_list");
    expect(ordinary.error?.code).toBe("42501");
    await designersPage.goto({ expectTitle: false });
    await expect(page).toHaveURL("/");
  },
);

editorTest("editors can create designers", async ({ localDatabase, testUser, designersPage }) => {
  const username = `Editor designer ${crypto.randomUUID()}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${username}`;
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  await designersPage.goto();
  await designersPage.search.fill(username);
  await designersPage.createItem(username);
});

test("creates, renames and deletes designers, retaining failed drafts", async ({
  page,
  localDatabase,
  designersPage,
  managePage,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Designer ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.designers WHERE username IN (${original}, ${renamed})`;
  });
  await managePage.goto();
  await managePage.dataLink.click();
  await designersPage.tab.select();
  await designersPage.search.fill(suffix);
  const create = await designersPage.openCreateDialog();
  await create.name.fill(original);
  await create.submit.click();
  await expect(create.root).not.toBeVisible();
  await designersPage.createButton.click();
  await create.name.fill(original);
  await create.submit.click();
  await expect(create.error).toHaveText("Failed to create designer");
  await expect(create.name).toHaveValue(original);
  await create.cancel.click();
  const edit = await designersPage.openEditDialog(original);
  await edit.name.fill(renamed);
  await edit.submit.click();
  await expect(designersPage.getEditButton(renamed)).toBeVisible();
  await designersPage.deleteItem(renamed);
  await expect(designersPage.getText(renamed)).toHaveCount(0);
  await page.reload();
  await expect(designersPage.getText(renamed)).toHaveCount(0);
});

test("refreshes deletion eligibility when an admin links or unlinks an account", async ({
  localDatabase,
  testUser,
  designersPage,
  managePage,
  manageBack,
  usersPage,
}) => {
  const username = `Linked ${crypto.randomUUID()}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM private.designer_users WHERE auth_user_id = ${testUser.id}`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${username}`;
  });
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${username})`;

  await designersPage.goto();
  await designersPage.search.fill(username);
  await expect(designersPage.getDeleteButton(username)).toBeEnabled();
  await manageBack.link.click();
  await managePage.usersLink.click();
  await usersPage.getUser(testUser.email).click();
  await usersPage.linkDesigner(username);
  await expect
    .poll(async () => {
      const result = await localDatabase.sql`
      SELECT 1 FROM private.designer_users WHERE auth_user_id = ${testUser.id} AND designer_username = ${username}
    `;
      return result.rowCount;
    })
    .toBe(1);
  await manageBack.link.click();
  await managePage.dataLink.click();
  await designersPage.tab.select();
  await designersPage.search.fill(username);
  await expect(designersPage.getDeleteButton(username)).toBeDisabled();
  await manageBack.link.click();
  await managePage.usersLink.click();
  await usersPage.getUser(testUser.email).click();
  await usersPage.linkDesigner("N/A");
  await expect
    .poll(async () => {
      const result = await localDatabase.sql`
      SELECT 1 FROM private.designer_users WHERE auth_user_id = ${testUser.id}
    `;
      return result.rowCount;
    })
    .toBe(0);
  await manageBack.link.click();
  await managePage.dataLink.click();
  await designersPage.tab.select();
  await designersPage.search.fill(username);
  await expect(designersPage.getDeleteButton(username)).toBeEnabled();
});

test("preserves keyset and account links when renaming and refuses linked deletion", async ({
  page,
  localDatabase,
  testUser,
  designersPage,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Used ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  const profile = `Profile ${suffix}`;
  const keysetId = `designer-${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM private.designer_users WHERE auth_user_id = ${testUser.id}`;
    await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username IN (${original}, ${renamed})`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${original})`;
  await localDatabase.sql`INSERT INTO private.designer_users (designer_username, auth_user_id) VALUES (${original}, ${testUser.id})`;
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: "Example",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      designers: [original],
    },
  ]);

  await designersPage.goto();
  await designersPage.search.fill(suffix);
  const edit = await designersPage.openEditDialog(original);
  await edit.name.fill(renamed);
  await edit.submit.click();
  await expect(designersPage.getDeleteButton(renamed)).toBeDisabled();
  const links = await localDatabase.sql<{ designer_name: string; designer_username: string }>`
    SELECT designs.designer_name, designer_users.designer_username
    FROM public.designs JOIN private.designer_users ON designer_users.designer_username = designs.designer_name
    WHERE designs.keyset_id = ${keysetId} AND designer_users.auth_user_id = ${testUser.id}
  `;
  expect(links.rows).toEqual([{ designer_name: renamed, designer_username: renamed }]);
  await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
  await page.reload();
  await expect(designersPage.getDeleteButton(renamed)).toBeDisabled();
  await localDatabase.sql`DELETE FROM private.designer_users WHERE auth_user_id = ${testUser.id}`;
  await page.reload();
  await expect(designersPage.getDeleteButton(renamed)).toBeEnabled();
  await localDatabase.sql`INSERT INTO private.designer_users (designer_username, auth_user_id) VALUES (${renamed}, ${testUser.id})`;
  await designersPage.deleteItem(renamed);
  await expect(
    page.getByText(
      `Could not delete ${renamed}. Unlink any account and ensure each keyset has another designer.`,
    ),
  ).toBeVisible();
  await expect(designersPage.getText(renamed)).toBeVisible();
});

test("deletes a designer with collaborators but refuses to leave a keyset without one", async ({
  localDatabase,
  designersPage,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Designer ${suffix}`;
  const collaborator = `Collaborator ${suffix}`;
  const profile = `Profile ${suffix}`;
  const keysetId = `collaboration-${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username IN (${original}, ${collaborator})`;
    await localDatabase.sql`DELETE FROM public.profiles WHERE name = ${profile}`;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${profile})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${original}), (${collaborator})`;
  await localDatabase.sql`INSERT INTO public.catalog_review_issues (designer_name, reason) VALUES (${original}, 'Review designer')`;
  await seedKeysets([
    {
      id: keysetId,
      profile,
      colorway: "Example",
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      designers: [original, collaborator],
    },
  ]);

  await designersPage.goto();
  await designersPage.search.fill(suffix);
  await designersPage.deleteItem(original);
  await expect(designersPage.getText(original)).toHaveCount(0);
  const remaining = await localDatabase.sql<{ designer_name: string }>`
    SELECT designer_name FROM public.designs WHERE keyset_id = ${keysetId}
  `;
  expect(remaining.rows).toEqual([{ designer_name: collaborator }]);
  const issues = await localDatabase.sql`
    SELECT id FROM public.catalog_review_issues WHERE designer_name = ${original}
  `;
  expect(issues.rowCount).toBe(0);

  await expect(designersPage.getDeleteButton(collaborator)).toBeDisabled();
  await expect(designersPage.getText(collaborator)).toBeVisible();
});
