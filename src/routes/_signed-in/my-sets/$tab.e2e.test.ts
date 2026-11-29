import { SignInPage } from "#/routes/sign-in.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { authenticationFixtures, createTest, expect } from "#e2e/fixtures";

import { MySetsPage } from "./$tab.e2e.model";

const test = createTest({
  mySetsPage: MySetsPage,
  signInPage: SignInPage,
  navigationBar: NavigationBar,
  appBar: AppBar,
});
const authenticatedTest = test.extend(authenticationFixtures);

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
