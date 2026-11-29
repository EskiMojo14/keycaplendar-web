import { randomUUID } from "node:crypto";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

import { SignInPage } from "#/routes/sign-in.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, expect } from "#e2e/fixtures";
import { getLocalSupabase } from "#e2e/fixtures/local-supabase";

import { MySetsPage } from "./$tab.e2e.model";

const test = createTest({
  mySetsPage: MySetsPage,
  signInPage: SignInPage,
  navigationBar: NavigationBar,
  appBar: AppBar,
});

async function deleteTestUser(admin: SupabaseClient, userId: string) {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw error;
}

const authenticatedTest = test.extend<{ signedIn: void }>({
  signedIn: [
    async ({ page, baseURL }, provide) => {
      if (!baseURL) throw new Error("An E2E base URL is required.");
      const supabase = getLocalSupabase();
      const admin = createClient(supabase.url, supabase.serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const email = `e2e-${randomUUID()}@example.com`;
      const password = randomUUID();
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error) throw error;

      try {
        const cookies = new Map<string, string>();
        const client = createServerClient(supabase.url, supabase.publishableKey, {
          cookies: {
            getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
            setAll: (updates) => {
              for (const { name, value } of updates) cookies.set(name, value);
            },
          },
        });
        const { error: signInError } = await client.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        const browserCookies = [...cookies].map(([name, value]) => ({ name, value, url: baseURL }));
        await page.context().addCookies(browserCookies);
        await provide();
      } finally {
        await deleteTestUser(admin, data.user.id);
      }
    },
    { auto: true },
  ],
});

test("signed-out visitors cannot open My Sets directly", async ({
  mySetsPage,
  signInPage,
  page,
}) => {
  await mySetsPage.goto();
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(signInPage.githubButton).toBeVisible();
});

authenticatedTest(
  "a session survives reload and sign-out removes access",
  async ({ mySetsPage, signInPage, navigationBar, appBar, page }) => {
    await mySetsPage.goto();
    await expect(appBar.title).toHaveText("My Sets");
    await expect(navigationBar.getLink("My Sets")).toBeVisible();
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(appBar.title).toHaveText("My Sets");
    await appBar.accountButton.click();
    await appBar.signOut.click();
    await expect(page).toHaveURL("/");
    await expect(navigationBar.getLink("My Sets")).toBeHidden();
    await expect(appBar.accountLink).toBeVisible();
    const guardPage = await page.context().newPage();
    await guardPage.goto(mySetsPage.url);
    await expect(guardPage).toHaveURL((url) => signInPage.matchesUrl(url));
  },
);

authenticatedTest(
  "signing out in another tab leaves My Sets",
  async ({ mySetsPage, appBar, page }) => {
    await mySetsPage.goto();
    await expect(appBar.title).toHaveText("My Sets");

    const otherPage = await page.context().newPage();
    await otherPage.goto(mySetsPage.url);
    await page.waitForLoadState("networkidle");
    await otherPage.waitForLoadState("networkidle");
    const otherAppBar = new AppBar(otherPage);
    await expect(otherAppBar.title).toHaveText("My Sets");

    await appBar.accountButton.click();
    await appBar.signOut.click();
    await expect(otherPage).toHaveURL("/");
    await expect(otherAppBar.accountLink).toBeVisible();
  },
);
