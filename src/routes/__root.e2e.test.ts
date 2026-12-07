import { ExplorePage } from "#/routes/(keysets)/(explore)/{-$tab}.e2e.model";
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

test("the system contrast preference follows the browser's contrast setting", async ({ page }) => {
  await page.emulateMedia({ contrast: "more" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "system");
  const primary = () =>
    page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--md-sys-color-primary"));
  expect(await primary()).toMatch(
    /^(?:light-dark\(rgb\(0 51 45\), rgb\(175 255 242\)\)|light-dark\(#00332d,#affff2\))$/,
  );
  await page.emulateMedia({ contrast: "no-preference" });
  expect(await primary()).toMatch(
    /^(?:light-dark\(rgb\(0 106 96\), rgb\(130 213 200\)\)|light-dark\(#006a60,#82d5c8\))$/,
  );
});
