import { randomUUID } from "node:crypto";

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
  await navigationBar.getLink("Admin").click();
  await expect(page).toHaveURL("/admin/users");
  await page.getByRole("button", { name: "Designer", exact: true }).click();
  await expect(page).toHaveURL(/filter=/);
  await page.waitForLoadState("networkidle");

  expect(accountReads).toBe(initialReads);
});

test("signed-out visitors cannot open Admin", async ({ page, navigationBar }) => {
  await page.goto("/admin/users");
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(navigationBar.getLink("Admin")).toBeHidden();
});

authenticatedTest("ordinary users cannot see or open Admin", async ({ page, navigationBar }) => {
  await page.goto("/");
  await expect(navigationBar.getLink("Admin")).toBeHidden();
  await page.goto("/admin/users");
  await expect(page).toHaveURL("/");
  await expect(navigationBar.getLink("Admin")).toBeHidden();
});

adminTest(
  "admins lose access when their role is revoked",
  async ({ page, navigationBar, adminRole }) => {
    await page.goto("/admin");
    const adminLink = navigationBar.getLink("Admin");
    await expect(adminLink).toBeVisible();
    await adminRole.revoke();
    await page.goto("/admin");
    await expect(page).toHaveURL("/");
    await expect(adminLink).toBeHidden();
  },
);

adminTest(
  "switching accounts removes Admin access and signing out in another tab leaves Admin",
  async ({ page, navigationBar, appBar, testUser, supabaseAdmin, testStack }) => {
    const credentials = { email: `e2e-${randomUUID()}@example.com`, password: randomUUID() };
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
    });
    if (error) throw error;
    testStack.defer(async () => {
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(data.user.id);
      if (deleteError) throw deleteError;
    });

    await page.goto("/admin");
    await expect(navigationBar.getLink("Admin")).toBeVisible();
    const otherPage = await page.context().newPage();
    await otherPage.goto("/admin");
    await otherPage.waitForLoadState("networkidle");
    await signInWithLocalOAuth(page, credentials.email);
    await expect(page).toHaveURL("/");
    await expect(navigationBar.getLink("Admin")).toBeHidden();
    await expect(otherPage).toHaveURL("/");
    const otherNavigation = new NavigationBar(otherPage);
    await expect(otherNavigation.getLink("Admin")).toBeHidden();

    await signInWithLocalOAuth(page, testUser.email);
    await expect(navigationBar.getLink("Admin")).toBeVisible();
    await navigationBar.getLink("Admin").click();
    await expect(page).toHaveURL("/admin/users");

    await otherPage.goto("/admin");
    await otherPage.waitForLoadState("networkidle");
    await page.waitForLoadState("networkidle");
    await appBar.accountButton.click();
    await appBar.signOut.click();
    await expect(otherPage).toHaveURL("/");
    await expect(navigationBar.getLink("Admin")).toBeHidden();
    await otherPage.close();
  },
);
