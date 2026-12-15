import * as crypto from "node:crypto";

import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  supabaseFixtures,
} from "#e2e/fixtures";
import { signInWithLocalOAuth } from "#e2e/fixtures/local-sign-in";
import { serverFns } from "#e2e/fixtures/server-fns.gen";

const test = createTest({ navigationBar: NavigationBar, appBar: AppBar });
const authenticatedTest = test.extend(authenticationFixtures);
const editorTest = authenticatedTest.extend(databaseFixtures);
const adminTest = authenticatedTest
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

adminTest("protected navigation reuses the cached account", async ({ page, navigationBar }) => {
  let accountReads = 0;
  await page.route(serverFns["src/shared/lib/auth/index.ts"].getCurrentAccountFn.url, (route) => {
    accountReads++;
    return route.continue();
  });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const initialReads = accountReads;

  await navigationBar.getLink("My Sets").click();
  await expect(page).toHaveURL("/my-sets/favorites");
  await navigationBar.getLink("Manage").click();
  await expect(page).toHaveURL("/manage");
  await page.getByRole("link", { name: "Users", exact: true }).click();
  await expect(page).toHaveURL("/manage/users");
  await page.getByRole("button", { name: "Designer", exact: true }).click();
  await expect(page).toHaveURL(/filter=/);
  await page.waitForLoadState("networkidle");

  expect(accountReads).toBe(initialReads);
});

test("signed-out visitors cannot open Manage", async ({ page, navigationBar }) => {
  await page.goto("/manage/users");
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(navigationBar.getLink("Manage")).toBeHidden();
});

authenticatedTest("ordinary users cannot see or open Manage", async ({ page, navigationBar }) => {
  await page.goto("/");
  await expect(navigationBar.getLink("Manage")).toBeHidden();
  await page.goto("/manage");
  await expect(page).toHaveURL("/");
  await page.goto("/manage/users");
  await expect(page).toHaveURL("/");
  await page.goto("/manage/data/profiles");
  await expect(page).toHaveURL("/");
  await expect(navigationBar.getLink("Manage")).toBeHidden();
});

editorTest(
  "editors can open Manage but cannot open Users",
  async ({ page, navigationBar, localDatabase, testUser }) => {
    await using cleanup = new AsyncDisposableStack();
    cleanup.defer(async () => {
      await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
    });
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
    await page.goto("/");
    await navigationBar.getLink("Manage").click();
    await expect(page).toHaveURL("/manage");
    await page.goto("/manage/users");
    await expect(page).toHaveURL("/");
  },
);

adminTest(
  "admins lose access when their role is revoked",
  async ({ page, navigationBar, adminRole }) => {
    await page.goto("/manage");
    const manageLink = navigationBar.getLink("Manage");
    await expect(manageLink).toBeVisible();
    await adminRole.revoke();
    await page.goto("/manage");
    await expect(page).toHaveURL("/");
    await expect(manageLink).toBeHidden();
  },
);

adminTest(
  "switching accounts removes Manage access and signing out in another tab leaves Manage",
  async ({ page, navigationBar, appBar, testUser, supabaseAdmin, testStack }) => {
    const credentials = {
      email: `e2e-${crypto.randomUUID()}@example.com`,
      password: crypto.randomUUID(),
    };
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
    });
    if (error) throw error;
    testStack.defer(async () => {
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(data.user.id);
      if (deleteError) throw deleteError;
    });

    await page.goto("/manage");
    await expect(navigationBar.getLink("Manage")).toBeVisible();
    const otherPage = await page.context().newPage();
    await otherPage.goto("/manage/users");
    await otherPage.waitForLoadState("networkidle");
    await signInWithLocalOAuth(page, credentials.email);
    await expect(page).toHaveURL("/");
    await expect(navigationBar.getLink("Manage")).toBeHidden();
    await expect(otherPage).toHaveURL("/");
    const otherNavigation = new NavigationBar(otherPage);
    await expect(otherNavigation.getLink("Manage")).toBeHidden();

    await signInWithLocalOAuth(page, testUser.email);
    await expect(navigationBar.getLink("Manage")).toBeVisible();
    await navigationBar.getLink("Manage").click();
    await expect(page).toHaveURL("/manage");

    await otherPage.goto("/manage/users");
    await otherPage.waitForLoadState("networkidle");
    await page.waitForLoadState("networkidle");
    await appBar.accountButton.click();
    await appBar.signOut.click();
    await expect(otherPage).toHaveURL("/");
    await expect(navigationBar.getLink("Manage")).toBeHidden();
    await otherPage.close();
  },
);
