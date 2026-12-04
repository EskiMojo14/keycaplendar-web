import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import * as v from "valibot";

import { ExplorePage } from "#/routes/(explore)/{-$tab}.e2e.model";
import { SignInPage } from "#/routes/sign-in.e2e.model";
import { StatisticsPage } from "#/routes/statistics/$tab.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { authenticationFixtures, createTest, expect } from "#e2e/fixtures";
import { getLocalSupabase } from "#e2e/fixtures/local-supabase";
import type { Database } from "#types/supabase.gen";

import { MySetsPage } from "./$tab.e2e.model";

const test = createTest({
  mySetsPage: MySetsPage,
  explorePage: ExplorePage,
  signInPage: SignInPage,
  statisticsPage: StatisticsPage,
  navigationBar: NavigationBar,
  appBar: AppBar,
  snackbar: Snackbar,
});
const authenticatedTest = test.extend(authenticationFixtures);

async function readAccount(page: Page) {
  return page.evaluate(async () => {
    const moduleUrl = "/src/shared/lib/auth/index.ts";
    // oxlint-disable-next-line typescript/consistent-type-imports
    const { getCurrentAccount }: typeof import("#/shared/lib/auth") = await import(
      /* @vite-ignore */ moduleUrl
    );
    return getCurrentAccount();
  });
}

authenticatedTest(
  "the account menu identifies the signed-in user and updates their display name",
  async ({ page, appBar, testUser }) => {
    async function updateUserMetadata(data: Record<string, string>) {
      await page.evaluate(async (metadata) => {
        const moduleUrl = "/src/shared/lib/supabase.ts";
        // oxlint-disable-next-line typescript/consistent-type-imports
        const { createClient: createBrowserClient }: typeof import("#/shared/lib/supabase") =
          await import(/* @vite-ignore */ moduleUrl);
        const { error } = await createBrowserClient().auth.updateUser({ data: metadata });
        if (error) throw error;
      }, data);
    }

    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const account = await readAccount(page);
    expect(account?.metadata.avatar_color).toBeDefined();
    await expect(appBar.accountButton.getByText("E", { exact: true })).toBeVisible();
    await appBar.accountButton.focus();
    await appBar.accountButton.press("Enter");
    await expect(page.getByRole("group", { name: testUser.email })).toBeVisible();
    await expect(appBar.signOut).toBeFocused();
    await appBar.signOut.press("Escape");
    await expect(appBar.accountButton).toBeFocused();

    await updateUserMetadata({ full_name: "Test User" });

    await expect(appBar.accountButton.getByText("T", { exact: true })).toBeVisible();
    await appBar.accountButton.click();
    const accountGroup = page.getByRole("group", { name: `Test User ${testUser.email}` });
    await expect(accountGroup.getByText("Test User", { exact: true })).toBeVisible();
    await expect(accountGroup.getByText(testUser.email, { exact: true })).toBeVisible();
    await appBar.accountButton.click();
    await updateUserMetadata({ avatar_url: "/logo192.png" });

    await expect(appBar.accountButton.getByAltText("")).toBeVisible();
    await updateUserMetadata({ avatar_url: "/missing-avatar.png" });
    await expect(appBar.accountButton.getByText("T", { exact: true })).toBeVisible();
    await updateUserMetadata({ avatar_url: "/logo192.png" });
    await expect(appBar.accountButton.getByAltText("")).toBeVisible();
    await page.reload();
    await page.waitForLoadState("networkidle");
    const reloadedAccount = await readAccount(page);
    expect(reloadedAccount?.metadata.avatar_color).toBe(account?.metadata.avatar_color);
    await expect(appBar.accountButton.getByAltText("")).toBeVisible();
    await appBar.accountButton.click();
    await expect(page.getByRole("group", { name: `Test User ${testUser.email}` })).toBeVisible();
  },
);

authenticatedTest(
  "switching accounts loads the new account metadata",
  async ({ page, appBar, baseURL }) => {
    const supabase = getLocalSupabase();
    const admin = createClient<Database>(supabase.url, supabase.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const credentials = { email: `e2e-${randomUUID()}@example.com`, password: randomUUID() };
    const { data, error } = await admin.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
      user_metadata: { full_name: "Second User" },
    });
    if (error) throw error;
    const secondUser = data.user;

    async function deleteSecondUser() {
      const { error: deleteError } = await admin.auth.admin.deleteUser(secondUser.id);
      if (deleteError) throw deleteError;
    }

    try {
      await page.goto("/");
      const firstAccount = await readAccount(page);
      expect(firstAccount).not.toBeNull();
      const browser = page.context().browser();
      if (!browser || !baseURL) throw new Error("A browser and base URL are required.");
      const firstContext = await browser.newContext({ baseURL });
      try {
        await firstContext.addCookies(await page.context().cookies());
        const firstPage = await firstContext.newPage();
        await firstPage.goto("/");

        const secondColor = firstAccount?.metadata.avatar_color === "red" ? "blue" : "red";
        const { error: updateError } = await admin
          .from("user_metadata")
          .update({ avatar_color: secondColor })
          .eq("user_id", secondUser.id);
        if (updateError) throw updateError;

        await page.evaluate(async (newCredentials) => {
          const moduleUrl = "/src/shared/lib/supabase.ts";
          // oxlint-disable-next-line typescript/consistent-type-imports
          const { createClient: createBrowserClient }: typeof import("#/shared/lib/supabase") =
            await import(/* @vite-ignore */ moduleUrl);
          const { error: signInError } =
            await createBrowserClient().auth.signInWithPassword(newCredentials);
          if (signInError) throw signInError;
        }, credentials);

        await expect(appBar.accountButton.getByText("S", { exact: true })).toBeVisible();
        await appBar.accountButton.click();
        await expect(
          page.getByRole("group", { name: `Second User ${credentials.email}` }),
        ).toBeVisible();
        const secondAccount = await readAccount(page);
        expect(secondAccount?.id).toBe(secondUser.id);
        expect(secondAccount?.metadata.avatar_color).toBe(secondColor);
        await Promise.all([firstPage.reload(), page.reload()]);
        const [firstAfterReload, secondAfterReload] = await Promise.all([
          readAccount(firstPage),
          readAccount(page),
        ]);
        expect(firstAfterReload).toEqual(firstAccount);
        expect(secondAfterReload).toEqual(secondAccount);
        const firstAppBar = new AppBar(firstPage);
        await expect(firstAppBar.accountButton.getByText("E", { exact: true })).toBeVisible();
        await expect(appBar.accountButton.getByText("S", { exact: true })).toBeVisible();
      } finally {
        await firstContext.close();
      }
    } finally {
      await deleteSecondUser();
    }
  },
);

authenticatedTest(
  "navigation keeps each page's app bar, tabs and content in sync",
  async ({ explorePage, statisticsPage, mySetsPage, navigationBar, appBar, page }) => {
    await explorePage.goto();
    await page.waitForLoadState("networkidle");
    await expect(appBar.title).toHaveText("KeycapLendar");
    const calendar = explorePage.getTab("calendar");
    await expect(calendar.tabLink).toHaveAttribute("aria-current", "page");
    await expect(
      explorePage.main.getByRole("heading", { name: "Calendar is coming soon" }),
    ).toBeVisible();
    await explorePage.getTab("live").select();
    await expect(
      explorePage.main.getByRole("heading", { name: "Live sets are coming soon" }),
    ).toBeVisible();
    await page.goBack();
    await expect(calendar.tabLink).toHaveAttribute("aria-current", "page");
    await expect(
      explorePage.main.getByRole("heading", { name: "Calendar is coming soon" }),
    ).toBeVisible();

    await navigationBar.getLink("Statistics").click();
    await expect(page).toHaveURL(statisticsPage.url);
    await expect(appBar.title).toHaveText("Statistics");
    await expect(statisticsPage.tabs).toBeVisible();
    await expect(explorePage.tabs).toBeHidden();
    await expect(statisticsPage.tabs.getByRole("link", { name: "Summary" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      statisticsPage.main.getByRole("heading", { name: "Statistics summary is coming soon" }),
    ).toBeVisible({ timeout: 15_000 });

    await navigationBar.getLink("My Sets").click();
    await expect(page).toHaveURL(mySetsPage.url);
    await expect(appBar.title).toHaveText("My Sets");
    await expect(mySetsPage.tabs).toBeVisible();
    await expect(statisticsPage.tabs).toBeHidden();
    await expect(mySetsPage.tabs.getByRole("link", { name: "Favourites" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      mySetsPage.main.getByRole("heading", { name: "Favourite sets are coming soon" }),
    ).toBeVisible();
    await mySetsPage.tabs.getByRole("link", { name: "Bought" }).click();
    await expect(
      mySetsPage.main.getByRole("heading", { name: "Bought sets are coming soon" }),
    ).toBeVisible();
    await mySetsPage.tabs.getByRole("link", { name: "Hidden" }).click();
    await expect(
      mySetsPage.main.getByRole("heading", { name: "Hidden sets are coming soon" }),
    ).toBeVisible();
  },
);

test("signed-out visitors cannot open My Sets directly", async ({
  mySetsPage,
  signInPage,
  page,
}) => {
  await page.goto(mySetsPage.url);
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(page).toHaveTitle(signInPage.title);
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
  "failed remote sign-out shows a dismissible snackbar after signing out locally",
  async ({ mySetsPage, navigationBar, appBar, snackbar, page }) => {
    const supabase = getLocalSupabase();
    const logoutUrl = `${supabase.url}/auth/v1/logout?scope=local`;
    await page.route(logoutUrl, (route) =>
      route.fulfill({
        status: 400,
        json: { code: "unexpected_failure", message: "The sign-out request failed." },
      }),
    );

    await mySetsPage.goto();
    await page.waitForLoadState("networkidle");
    await appBar.accountButton.click();
    await appBar.signOut.click();

    await expect(snackbar.getMessage("Could not sign out. Please try again.")).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(appBar.accountLink).toBeVisible();
    await expect(navigationBar.getLink("My Sets")).toBeHidden();
    await snackbar.dismissButton.focus();
    await snackbar.dismissButton.press("Enter");
    await expect(snackbar.surface).toBeHidden();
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

authenticatedTest(
  "sign out remains available after another tab signs back in",
  async ({ testUser, appBar, page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const otherPage = await page.context().newPage();
    await otherPage.goto("/");
    await otherPage.waitForLoadState("networkidle");
    const otherAppBar = new AppBar(otherPage);

    await appBar.accountButton.click();
    await appBar.signOut.click();
    await expect(appBar.accountLink).toBeVisible();
    await expect(otherAppBar.accountLink).toBeVisible();

    await otherPage.evaluate(async (credentials) => {
      const moduleUrl = "/src/shared/lib/supabase.ts";
      // oxlint-disable-next-line typescript/consistent-type-imports
      const { createClient: createBrowserClient }: typeof import("#/shared/lib/supabase") =
        await import(/* @vite-ignore */ moduleUrl);
      const { error } = await createBrowserClient().auth.signInWithPassword(credentials);
      if (error) throw error;
    }, testUser);

    await expect(appBar.accountButton).toBeVisible();
    await appBar.accountButton.click();
    await expect(appBar.signOut).toBeEnabled();
    await appBar.signOut.click();
    await expect(appBar.accountLink).toBeVisible();
  },
);

authenticatedTest(
  "a revoked refresh token is treated as signed out on a protected route",
  async ({ page, mySetsPage, signInPage }) => {
    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find((cookie) => cookie.name.endsWith("-auth-token"));
    if (!sessionCookie?.value.startsWith("base64-")) {
      throw new Error("The test session cookie was not found.");
    }
    const session = v.parse(
      v.looseObject({
        access_token: v.string(),
        refresh_token: v.string(),
        expires_at: v.number(),
      }),
      JSON.parse(Buffer.from(sessionCookie.value.slice(7), "base64url").toString()),
    );
    const supabase = getLocalSupabase();
    const admin = createClient(supabase.url, supabase.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await admin.auth.admin.signOut(session.access_token);
    if (error) throw error;
    session.expires_at = 1;
    await page.context().addCookies([
      {
        ...sessionCookie,
        value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
      },
    ]);

    await page.goto(mySetsPage.url);
    await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
    await expect(signInPage.githubButton).toBeVisible();
  },
);

authenticatedTest(
  "deleting an account after confirmation signs out and removes the user",
  async ({ mySetsPage, navigationBar, appBar, snackbar, testUser, page }) => {
    await mySetsPage.goto();
    await page.waitForLoadState("networkidle");
    await appBar.accountButton.click();
    await appBar.deleteAccount.click();
    const cancelButton = appBar.deleteAccountDialog.getByRole("button", { name: "Cancel" });
    await expect(cancelButton).toBeFocused();
    await cancelButton.press("Enter");
    await expect(appBar.deleteAccountDialog).toBeHidden();
    await expect(appBar.accountButton).toBeFocused();

    await appBar.accountButton.click();
    await appBar.deleteAccount.click();
    await appBar.deleteAccountDialog.getByRole("button", { name: "Delete account" }).click();

    await expect(snackbar.getMessage("Your account has been deleted.")).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(appBar.accountLink).toBeVisible();
    await expect(navigationBar.getLink("My Sets")).toBeHidden();

    const supabase = getLocalSupabase();
    const client = createClient(supabase.url, supabase.publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await client.auth.signInWithPassword(testUser);
    expect(error?.code).toBe("invalid_credentials");
  },
);
