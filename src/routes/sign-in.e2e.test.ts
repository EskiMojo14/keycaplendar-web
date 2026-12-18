import * as crypto from "node:crypto";

import { ExplorePage } from "#/routes/(keysets)/(explore)/{-$tab}.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, databaseFixtures, expect, testUserFixtures } from "#e2e/fixtures";
import { localMailbox, withLocalOAuth } from "#e2e/fixtures/local-sign-in";

import { SignInPage } from "./sign-in.e2e.model";

const test = createTest({
  explorePage: ExplorePage,
  navigationBar: NavigationBar,
  appBar: AppBar,
  signInPage: SignInPage,
});
const userTest = test.extend(testUserFixtures);
const databaseTest = test.extend(databaseFixtures);
const requestedPage = "/my-sets/favorites?sort=recent#top";

test("signed-out visitors can open sign-in from the account action", async ({
  explorePage,
  navigationBar,
  appBar,
  signInPage,
  page,
}) => {
  await explorePage.goto();
  await expect(navigationBar.getLink("My Sets")).toBeHidden();
  await appBar.accountLink.click();
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(signInPage.githubButton).toBeVisible();
  await expect(signInPage.googleButton).toHaveCount(0);
});

test("an unsuccessful callback shows a retryable sign-in error", async ({ page, signInPage }) => {
  const callback = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/auth/callback",
  );
  await page.goto("/auth/callback?error=access_denied");
  const response = await callback;
  expect(response.status()).toBe(302);
  expect(response.headers()["server-timing"]).toContain('app;desc="Until response headers"');
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(signInPage.error).toHaveText("Sign-in failed. Please try again.");
  await expect(signInPage.githubButton).toBeVisible();
});

test("a callback without a PKCE verifier shows a retryable sign-in error", async ({
  page,
  signInPage,
}) => {
  await page.goto("/auth/callback?code=invalid");
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(signInPage.error).toHaveText("Sign-in failed. Please try again.");
  await expect(signInPage.githubButton).toBeVisible();
});

test("a failed callback keeps the destination for a retry", async ({
  page,
  context,
  signInPage,
  baseURL,
}) => {
  if (!baseURL) throw new Error("The E2E base URL is required.");
  await context.addCookies([
    {
      name: "sign-in-redirect",
      value: encodeURIComponent("/my-sets/favorites?sort=recent#top"),
      url: new URL("/auth/callback", baseURL).toString(),
    },
  ]);
  await page.goto("/auth/callback?error=access_denied");
  await expect(page).toHaveURL((url) => {
    return (
      signInPage.matchesUrl(url) &&
      url.searchParams.get("redirect") === "/my-sets/favorites?sort=recent#top"
    );
  });
  await expect(signInPage.error).toBeVisible();
});

userTest(
  "a retry preserves repeated leading slashes through the successful callback",
  async ({ page, testUser, signInPage, baseURL }) => {
    if (!baseURL) throw new Error("The E2E base URL is required.");
    const doubleSlashDestination = `${baseURL}//my-sets/favorites?sort=recent#top`;
    const signIn = new URL("/sign-in", baseURL);
    signIn.searchParams.set("redirect", doubleSlashDestination);
    await withLocalOAuth(
      page,
      testUser.email,
      async () => {
        await page.goto(signIn.toString());
        await page.waitForLoadState("networkidle");
        await signInPage.githubButton.click();
        await expect(signInPage.error).toBeVisible();
        await page.waitForLoadState("networkidle");

        const callback = page.waitForResponse((response) => {
          const url = new URL(response.url());
          return url.pathname === "/auth/callback" && url.searchParams.has("code");
        });
        await signInPage.githubButton.click();
        const response = await callback;
        expect(response.status()).toBe(302);
        expect(response.headers().location).toBe(doubleSlashDestination);
        await expect(page).toHaveURL(`${baseURL}/my-sets/favorites?sort=recent#top`);
      },
      { failFirst: true },
    );
  },
);

for (const { destination, retry } of [
  { destination: undefined, retry: false },
  { destination: "/my-sets/favorites?sort=recent#top", retry: false },
  { destination: "/my-sets/favorites?sort=recent#top", retry: true },
]) {
  userTest(
    `GitHub sign-in completes the PKCE callback ${retry ? "after retry" : destination ? "to the requested page" : "to home"}`,
    async ({ page, context, testUser, signInPage, navigationBar, appBar }) => {
      await withLocalOAuth(
        page,
        testUser.email,
        async () => {
          if (destination) {
            await page.goto(destination);
            await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
            expect(new URL(page.url()).hash).toBe("#top");
          } else {
            await signInPage.goto();
          }
          await page.waitForLoadState("networkidle");
          await signInPage.githubButton.click();
          if (retry) {
            await expect(signInPage.error).toBeVisible();
            await page.waitForLoadState("networkidle");
            await signInPage.githubButton.click();
          }
          await expect(page).toHaveURL(destination ?? "/");
          const cookies = await context.cookies();
          expect(cookies.some((cookie) => cookie.name === "sign-in-redirect")).toBe(false);
          await expect(navigationBar.getLink("My Sets")).toBeVisible();
          await expect(appBar.accountButton).toBeVisible();
          await page.reload();
          await expect(navigationBar.getLink("My Sets")).toBeVisible();
        },
        { failFirst: retry },
      );
    },
  );
}

userTest(
  "email sign-in with a code returns to the requested page",
  async ({ page, testUser, signInPage, navigationBar }) => {
    await using mailbox = localMailbox(page, testUser.email);
    await page.goto(requestedPage);
    await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
    await page.waitForLoadState("networkidle");
    await signInPage.requestEmail(testUser.email);
    await expect(signInPage.codeField).toBeFocused();
    const { code } = await mailbox.receive();
    await signInPage.codeField.fill(code);
    await signInPage.codeButton.click();
    await expect(page).toHaveURL(requestedPage);
    await expect(navigationBar.getLink("My Sets")).toBeVisible();
    await expect(page.context()).not.toHaveCookie("sign-in-redirect");
  },
);

userTest(
  "an incorrect email sign-in code can be corrected",
  async ({ page, testUser, signInPage, navigationBar }) => {
    await using mailbox = localMailbox(page, testUser.email);
    await signInPage.goto();
    await page.waitForLoadState("networkidle");
    await signInPage.requestEmail(testUser.email);
    const { code } = await mailbox.receive();
    const incorrect = code === "000000" ? "111111" : "000000";
    await signInPage.codeField.fill(incorrect);
    await signInPage.codeButton.click();
    await expect(signInPage.codeField).toHaveAccessibleDescription(
      /That code is incorrect or has expired\./,
    );
    await expect(signInPage.codeField).toBeFocused();
    await signInPage.codeField.fill(code);
    await signInPage.codeButton.click();
    await expect(page).toHaveURL("/");
    await expect(navigationBar.getLink("My Sets")).toBeVisible();
  },
);

userTest(
  "an emailed sign-in link returns to the requested page",
  async ({ page, testUser, signInPage, navigationBar }) => {
    await using mailbox = localMailbox(page, testUser.email);
    await page.goto(requestedPage);
    await page.waitForLoadState("networkidle");
    await signInPage.requestEmail(testUser.email);
    const { link } = await mailbox.receive();
    expect(link.origin).toBe(new URL(page.url()).origin);
    await page.goto(link.toString());
    await expect(signInPage.linkHeading).toBeVisible();
    await page.waitForLoadState("networkidle");
    await signInPage.linkButton.click();
    await expect(page).toHaveURL(requestedPage);
    await expect(navigationBar.getLink("My Sets")).toBeVisible();
  },
);

userTest(
  "an emailed sign-in link works in another browser",
  async ({ page, browser, testUser, signInPage }) => {
    await using mailbox = localMailbox(page, testUser.email);
    await page.goto(requestedPage);
    await page.waitForLoadState("networkidle");
    await signInPage.requestEmail(testUser.email);
    const { link } = await mailbox.receive();

    await using otherContext = await browser.newContext();
    const otherPage = await otherContext.newPage();
    const otherNavigation = new NavigationBar(otherPage);
    const otherSignIn = new SignInPage(otherPage);
    await otherPage.goto(link.toString());
    await otherPage.waitForLoadState("networkidle");
    await otherSignIn.linkButton.click();
    // The destination is remembered only by the browser that asked for the email.
    await expect(otherPage).toHaveURL("/");
    await expect(otherNavigation.getLink("My Sets")).toBeVisible();
  },
);

userTest(
  "an emailed sign-in link still works after a mail scanner opens it",
  async ({ page, browser, testUser, signInPage, navigationBar }) => {
    await using mailbox = localMailbox(page, testUser.email);
    await page.goto(requestedPage);
    await page.waitForLoadState("networkidle");
    await signInPage.requestEmail(testUser.email);
    const { link } = await mailbox.receive();

    await using scannerContext = await browser.newContext();
    const scanned = await scannerContext.request.get(link.toString());
    expect(scanned.ok()).toBe(true);

    await page.goto(link.toString());
    await page.waitForLoadState("networkidle");
    await signInPage.linkButton.click();
    await expect(page).toHaveURL(requestedPage);
    await expect(navigationBar.getLink("My Sets")).toBeVisible();
  },
);

test("an invalid emailed sign-in link asks for a new email", async ({ page, signInPage }) => {
  await page.goto("/auth/callback?token_hash=pkce_invalid&type=email");
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await page.waitForLoadState("networkidle");
  await signInPage.linkButton.click();
  await expect(signInPage.error).toHaveText(
    "That sign-in link has expired or has already been used. Please sign in again.",
  );
  await expect(signInPage.emailField).toBeFocused();
});

databaseTest(
  "email sign-in creates an account for a new address",
  async ({ page, localDatabase, testStack, signInPage, navigationBar }) => {
    const email = `e2e-${crypto.randomUUID()}@example.com`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE email = ${email}`;
    });
    await using mailbox = localMailbox(page, email);
    await signInPage.goto();
    await page.waitForLoadState("networkidle");
    await signInPage.requestEmail(email);
    const { code } = await mailbox.receive();
    await signInPage.codeField.fill(code);
    await signInPage.codeButton.click();
    await expect(page).toHaveURL("/");
    await expect(navigationBar.getLink("My Sets")).toBeVisible();
  },
);
