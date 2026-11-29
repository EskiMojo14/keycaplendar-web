import { ExplorePage } from "#/routes/(explore)/{-$tab}.e2e.model";
import { SignInPage } from "#/routes/sign-in.e2e.model";
import { StatisticsPage } from "#/routes/statistics/$tab.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { authenticationFixtures, createTest, expect } from "#e2e/fixtures";

import { MySetsPage } from "./$tab.e2e.model";

const test = createTest({
  mySetsPage: MySetsPage,
  explorePage: ExplorePage,
  signInPage: SignInPage,
  statisticsPage: StatisticsPage,
  navigationBar: NavigationBar,
  appBar: AppBar,
});
const authenticatedTest = test.extend(authenticationFixtures);

authenticatedTest(
  "navigation keeps each page's app bar, tabs and content in sync",
  async ({ explorePage, statisticsPage, mySetsPage, navigationBar, appBar, page }) => {
    await explorePage.goto();
    await page.waitForLoadState("networkidle");
    await expect(appBar.title).toHaveText("KeycapLendar");
    const calendar = explorePage.getTab("calendar");
    await expect(calendar.tabLink).toHaveAttribute("aria-current", "page");
    await expect(explorePage.main).toHaveText("calendar");
    await explorePage.getTab("live").select();
    await expect(explorePage.main).toHaveText("live");
    await page.goBack();
    await expect(calendar.tabLink).toHaveAttribute("aria-current", "page");
    await expect(explorePage.main).toHaveText("calendar");

    await navigationBar.getLink("Statistics").click();
    await expect(page).toHaveURL(statisticsPage.url);
    await expect(appBar.title).toHaveText("Statistics");
    await expect(statisticsPage.tabs).toBeVisible();
    await expect(explorePage.tabs).toBeHidden();
    await expect(statisticsPage.tabs.getByRole("link", { name: "Summary" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(statisticsPage.main).toHaveText("summary", { timeout: 15_000 });

    await navigationBar.getLink("My Sets").click();
    await expect(page).toHaveURL(mySetsPage.url);
    await expect(appBar.title).toHaveText("My Sets");
    await expect(mySetsPage.tabs).toBeVisible();
    await expect(statisticsPage.tabs).toBeHidden();
    await expect(mySetsPage.tabs.getByRole("link", { name: "Favorites" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(mySetsPage.main).toHaveText("favorites");
  },
);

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
