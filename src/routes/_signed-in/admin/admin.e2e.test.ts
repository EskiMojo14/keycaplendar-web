import { randomUUID } from "node:crypto";

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
} from "#e2e/fixtures";
import { getLocalSupabase } from "#e2e/fixtures/local-supabase";

const test = createTest({ navigationBar: NavigationBar, appBar: AppBar });
const authenticatedTest = test.extend(authenticationFixtures);
const adminTest = authenticatedTest.extend(databaseFixtures).extend(adminFixtures);

async function deleteUser(admin: SupabaseClient, userId: string) {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw error;
}

test("signed-out visitors cannot open Admin", async ({ page, navigationBar }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/sign-in/);
  await expect(navigationBar.getLink("Admin")).toBeHidden();
});

authenticatedTest("ordinary users cannot see or open Admin", async ({ page, navigationBar }) => {
  await page.goto("/");
  await expect(navigationBar.getLink("Admin")).toBeHidden();
  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  await expect(navigationBar.getLink("Admin")).toBeHidden();
});

adminTest(
  "admins can navigate to Admin and lose access when their role is revoked",
  async ({ page, navigationBar, appBar, adminRole }) => {
    await page.goto("/");
    const adminLink = navigationBar.getLink("Admin");
    await expect(adminLink).toBeVisible();
    await adminLink.click();
    await expect(page).toHaveURL("/admin");
    await expect(adminLink).toHaveAttribute("aria-current", "page");
    await expect(appBar.title).toHaveText("Admin");
    await expect(page.getByText("Admin tools are coming soon")).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL("/admin");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

    await adminRole.revoke();
    await page.goto("/admin");
    await expect(page).toHaveURL("/");
    await expect(adminLink).toBeHidden();
  },
);

adminTest(
  "switching accounts removes Admin access and signing out in another tab leaves Admin",
  async ({ page, navigationBar, appBar, testUser }) => {
    const supabase = getLocalSupabase();
    const admin = createClient(supabase.url, supabase.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const credentials = { email: `e2e-${randomUUID()}@example.com`, password: randomUUID() };
    const { data, error } = await admin.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
    });
    if (error) throw error;

    try {
      await page.goto("/admin");
      await expect(navigationBar.getLink("Admin")).toBeVisible();
      await page.evaluate(async (nextCredentials) => {
        const moduleUrl = "/src/shared/lib/supabase.ts";
        // oxlint-disable-next-line typescript/consistent-type-imports
        const { createClient: createBrowserClient }: typeof import("#/shared/lib/supabase") =
          await import(/* @vite-ignore */ moduleUrl);
        const { error: signInError } =
          await createBrowserClient().auth.signInWithPassword(nextCredentials);
        if (signInError) throw signInError;
      }, credentials);
      await expect(page).toHaveURL("/");
      await expect(navigationBar.getLink("Admin")).toBeHidden();

      await page.evaluate(async (originalCredentials) => {
        const moduleUrl = "/src/shared/lib/supabase.ts";
        // oxlint-disable-next-line typescript/consistent-type-imports
        const { createClient: createBrowserClient }: typeof import("#/shared/lib/supabase") =
          await import(/* @vite-ignore */ moduleUrl);
        const { error: signInError } =
          await createBrowserClient().auth.signInWithPassword(originalCredentials);
        if (signInError) throw signInError;
      }, testUser);
      await expect(navigationBar.getLink("Admin")).toBeVisible();
      await navigationBar.getLink("Admin").click();
      await expect(page).toHaveURL("/admin");

      const otherPage = await page.context().newPage();
      await otherPage.goto("/admin");
      await otherPage.waitForLoadState("networkidle");
      await page.waitForLoadState("networkidle");
      await appBar.accountButton.click();
      await appBar.signOut.click();
      await expect(otherPage).toHaveURL("/");
      await expect(navigationBar.getLink("Admin")).toBeHidden();
      await otherPage.close();
    } finally {
      await deleteUser(admin, data.user.id);
    }
  },
);
