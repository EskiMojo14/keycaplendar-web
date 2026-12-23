import * as rootCopy from "#/routes/-copy";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { createTest, expect } from "#e2e/fixtures";

import * as copy from "./-copy";
import { StatisticsPage } from "./route.e2e.model";

const test = createTest({ statisticsPage: StatisticsPage, navigationBar: NavigationBar });

test("the statistics path opens the summary", async ({ page, statisticsPage }) => {
  await page.goto("/statistics");
  await expect(page).toHaveURL(statisticsPage.url);
  await expect(statisticsPage.getTab("summary")).toHaveAttribute("aria-current", "page");
  await expect(statisticsPage.getHeading("summary")).toBeVisible();
});

test("each statistics view has its own page", async ({ page, statisticsPage }) => {
  await page.goto("/statistics/vendors");
  await statisticsPage.getTab("summary").click();
  await expect(page).toHaveURL(statisticsPage.url);
  await expect(page).toHaveTitle(pageTitle(copy.metadata.summary.title));
  await expect(statisticsPage.getTab("summary")).toHaveAttribute("aria-current", "page");
  await expect(statisticsPage.getHeading("summary")).toBeVisible();
});

test("the Statistics destination keeps the current view", async ({
  navigationBar,
  page,
  statisticsPage,
}) => {
  await page.goto("/statistics/vendors");
  const destination = navigationBar.getLink(rootCopy.navigation.statistics);
  await expect(destination).toHaveAttribute("href", "/statistics/vendors");
  await page.goto("/search");
  await expect(destination).toHaveAttribute("href", statisticsPage.url);
});
