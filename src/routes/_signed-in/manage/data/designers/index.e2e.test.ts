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

const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(adminFixtures);
const signedInTest = base.extend(authenticationFixtures).extend(supabaseFixtures);
const editorTest = signedInTest.extend(databaseFixtures);

signedInTest(
  "users without a catalogue role cannot read deletion eligibility or open designer management",
  async ({ page, supabase, testUser }) => {
    const anonymous = await supabase.rpc("designer_management_list");
    expect(anonymous.error).not.toBeNull();
    const signIn = await supabase.auth.signInWithPassword(testUser);
    expect(signIn.error).toBeNull();
    const ordinary = await supabase.rpc("designer_management_list");
    expect(ordinary.error?.code).toBe("42501");
    await page.goto("/manage/data/designers");
    await expect(page).toHaveURL("/");
  },
);

editorTest("editors can create designers", async ({ page, localDatabase, testUser }) => {
  const username = `Editor designer ${crypto.randomUUID()}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${username}`;
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  await page.goto("/manage/data/designers");
  await page.getByRole("searchbox", { name: "Search designers" }).fill(username);
  await page.getByRole("button", { name: "Create designer" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Create designer" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(username);
  await dialog.getByRole("button", { name: "Create", exact: true }).click();
  await expect(page.getByRole("button", { name: `Edit ${username}` })).toBeVisible();
});

test("creates, renames and deletes designers, retaining failed drafts", async ({
  page,
  localDatabase,
}) => {
  const suffix = crypto.randomUUID();
  const original = `Designer ${suffix}`;
  const renamed = `Renamed ${suffix}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM public.designers WHERE username IN (${original}, ${renamed})`;
  });
  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Data management" })
    .getByRole("link", { name: "Designers" })
    .click();
  await page.getByRole("searchbox", { name: "Search designers" }).fill(suffix);
  await page.getByRole("button", { name: "Create designer" }).click();
  const create = page.getByRole("alertdialog", { name: "Create designer" });
  await create.getByRole("textbox", { name: "Name" }).fill(original);
  await create.getByRole("button", { name: "Create", exact: true }).click();
  await expect(create).not.toBeVisible();
  await page.getByRole("button", { name: "Create designer" }).click();
  await create.getByRole("textbox", { name: "Name" }).fill(original);
  await create.getByRole("button", { name: "Create", exact: true }).click();
  await expect(create.getByRole("alert")).toHaveText("Failed to create designer");
  await expect(create.getByRole("textbox", { name: "Name" })).toHaveValue(original);
  await create.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const edit = page.getByRole("alertdialog", { name: "Edit designer" });
  await edit.getByRole("textbox", { name: "Name" }).fill(renamed);
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: `Edit ${renamed}` })).toBeVisible();
  await page.getByRole("button", { name: `Delete ${renamed}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(renamed, { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(renamed, { exact: true })).toHaveCount(0);
});

test("refreshes deletion eligibility when an admin links or unlinks an account", async ({
  page,
  localDatabase,
  testUser,
}) => {
  const username = `Linked ${crypto.randomUUID()}`;
  await using cleanup = new AsyncDisposableStack();
  cleanup.defer(async () => {
    await localDatabase.sql`DELETE FROM private.designer_users WHERE auth_user_id = ${testUser.id}`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username = ${username}`;
  });
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${username})`;

  await page.goto("/manage/data/designers");
  await page.getByRole("searchbox", { name: "Search designers" }).fill(username);
  await expect(page.getByRole("button", { name: `Delete ${username}` })).toBeEnabled();
  await page.getByRole("link", { name: "Back to Manage" }).click();
  await page.getByRole("link", { name: "Users", exact: true }).click();
  await page
    .getByRole("list", { name: "Users" })
    .getByText(testUser.email, { exact: true })
    .click();
  await page.getByRole("combobox", { name: "Designer record" }).click();
  await page.getByRole("option", { name: username, exact: true }).click();
  await expect
    .poll(async () => {
      const result = await localDatabase.sql`
      SELECT 1 FROM private.designer_users WHERE auth_user_id = ${testUser.id} AND designer_username = ${username}
    `;
      return result.rowCount;
    })
    .toBe(1);
  await page.getByRole("link", { name: "Back to Manage" }).click();
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Data management" })
    .getByRole("link", { name: "Designers" })
    .click();
  await page.getByRole("searchbox", { name: "Search designers" }).fill(username);
  await expect(page.getByRole("button", { name: `Delete ${username}` })).toBeDisabled();
  await page.getByRole("link", { name: "Back to Manage" }).click();
  await page.getByRole("link", { name: "Users", exact: true }).click();
  await page
    .getByRole("list", { name: "Users" })
    .getByText(testUser.email, { exact: true })
    .click();
  await page.getByRole("combobox", { name: "Designer record" }).click();
  await page.getByRole("option", { name: "N/A", exact: true }).click();
  await expect
    .poll(async () => {
      const result = await localDatabase.sql`
      SELECT 1 FROM private.designer_users WHERE auth_user_id = ${testUser.id}
    `;
      return result.rowCount;
    })
    .toBe(0);
  await page.getByRole("link", { name: "Back to Manage" }).click();
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Data management" })
    .getByRole("link", { name: "Designers" })
    .click();
  await page.getByRole("searchbox", { name: "Search designers" }).fill(username);
  await expect(page.getByRole("button", { name: `Delete ${username}` })).toBeEnabled();
});

test("preserves keyset and account links when renaming and refuses linked deletion", async ({
  page,
  localDatabase,
  testUser,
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

  await page.goto("/manage/data/designers");
  await page.getByRole("searchbox", { name: "Search designers" }).fill(suffix);
  await page.getByRole("button", { name: `Edit ${original}` }).click();
  const edit = page.getByRole("alertdialog", { name: "Edit designer" });
  await edit.getByRole("textbox", { name: "Name" }).fill(renamed);
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeDisabled();
  const links = await localDatabase.sql<{ designer_name: string; designer_username: string }>`
    SELECT designs.designer_name, designer_users.designer_username
    FROM public.designs JOIN private.designer_users ON designer_users.designer_username = designs.designer_name
    WHERE designs.keyset_id = ${keysetId} AND designer_users.auth_user_id = ${testUser.id}
  `;
  expect(links.rows).toEqual([{ designer_name: renamed, designer_username: renamed }]);
  await localDatabase.sql`DELETE FROM public.keysets WHERE id = ${keysetId}`;
  await page.reload();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeDisabled();
  await localDatabase.sql`DELETE FROM private.designer_users WHERE auth_user_id = ${testUser.id}`;
  await page.reload();
  await expect(page.getByRole("button", { name: `Delete ${renamed}` })).toBeEnabled();
  await localDatabase.sql`INSERT INTO private.designer_users (designer_username, auth_user_id) VALUES (${renamed}, ${testUser.id})`;
  await page.getByRole("button", { name: `Delete ${renamed}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(
    page.getByText(
      `Could not delete ${renamed}. Unlink any account and ensure each keyset has another designer.`,
    ),
  ).toBeVisible();
  await expect(page.getByText(renamed, { exact: true })).toBeVisible();
});

test("deletes a designer with collaborators but refuses to leave a keyset without one", async ({
  page,
  localDatabase,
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

  await page.goto("/manage/data/designers");
  await page.getByRole("searchbox", { name: "Search designers" }).fill(suffix);
  await page.getByRole("button", { name: `Delete ${original}` }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText(original, { exact: true })).toHaveCount(0);
  const remaining = await localDatabase.sql<{ designer_name: string }>`
    SELECT designer_name FROM public.designs WHERE keyset_id = ${keysetId}
  `;
  expect(remaining.rows).toEqual([{ designer_name: collaborator }]);
  const issues = await localDatabase.sql`
    SELECT id FROM public.catalog_review_issues WHERE designer_name = ${original}
  `;
  expect(issues.rowCount).toBe(0);

  await expect(page.getByRole("button", { name: `Delete ${collaborator}` })).toBeDisabled();
  await expect(page.getByText(collaborator, { exact: true })).toBeVisible();
});
