import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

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

const test = createTest({ navigationBar: NavigationBar, appBar: AppBar });
const authenticatedTest = test.extend(authenticationFixtures);
const adminTest = authenticatedTest
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

interface Credentials {
  email: string;
  password: string;
}

async function signInAs(page: Page, credentials: Credentials) {
  await page.evaluate(async (nextCredentials) => {
    const moduleUrl = "/src/shared/lib/supabase.ts";
    // oxlint-disable-next-line typescript/consistent-type-imports
    const { createClient: createBrowserClient }: typeof import("#/shared/lib/supabase") =
      await import(/* @vite-ignore */ moduleUrl);
    const { error } = await createBrowserClient().auth.signInWithPassword(nextCredentials);
    if (error) throw error;
  }, credentials);
}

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

adminTest("Admin opens the Users page by default", async ({ page, navigationBar, appBar }) => {
  await page.goto("/");
  const adminLink = navigationBar.getLink("Admin");
  await expect(adminLink).toBeVisible();
  await adminLink.click();
  await expect(page).toHaveURL("/admin/users");
  await expect(adminLink).toHaveAttribute("aria-current", "page");
  await expect(appBar.title).toHaveText("Admin");
  const adminTabs = page.getByRole("navigation", { name: "Admin sections" });
  const usersTab = adminTabs.getByRole("link", { name: "Users" });
  await expect(usersTab).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("User management is coming soon")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.reload();
  await expect(page.getByText("User management is coming soon")).toBeVisible();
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
    await signInAs(page, credentials);
    await expect(page).toHaveURL("/");
    await expect(navigationBar.getLink("Admin")).toBeHidden();

    await signInAs(page, testUser);
    await expect(navigationBar.getLink("Admin")).toBeVisible();
    await navigationBar.getLink("Admin").click();
    await expect(page).toHaveURL("/admin/users");

    const otherPage = await page.context().newPage();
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
