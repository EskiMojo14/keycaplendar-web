import { ExplorePage } from "#/routes/(explore)/{-$tab}.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, expect } from "#e2e/fixtures";

import { NotFoundPage } from "./__root.e2e.model";

const test = createTest({
  notFoundPage: NotFoundPage,
  explorePage: ExplorePage,
  appBar: AppBar,
});

test("an unknown page hides the app bar and offers a way home", async ({
  notFoundPage,
  explorePage,
  appBar,
  page,
}) => {
  await notFoundPage.goto();
  await expect(notFoundPage.heading).toBeVisible();
  await expect(appBar.banner).toBeHidden();
  await page.waitForLoadState("networkidle");
  await notFoundPage.goHome.click();
  await expect(page).toHaveURL((url) => explorePage.matchesUrl(url));
  await expect(appBar.title).toHaveText("KeycapLendar");
  await page.goBack();
  await expect(notFoundPage.heading).toBeVisible();
  await expect(appBar.banner).toBeHidden();
});

test("an invalid statistics tab shows the not-found page", async ({ notFoundPage, page }) => {
  await page.goto("/statistics/not-a-tab");
  await expect(notFoundPage.heading).toBeVisible();
});
