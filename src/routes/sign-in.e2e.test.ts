import { ExplorePage } from "#/routes/(explore)/{-$tab}.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, expect } from "#e2e/fixtures";

import { SignInPage } from "./sign-in.e2e.model";

const test = createTest({
  explorePage: ExplorePage,
  navigationBar: NavigationBar,
  appBar: AppBar,
  signInPage: SignInPage,
});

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
  await page.goto("/auth/callback?error=access_denied");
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
