import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, expect } from "#e2e/fixtures";

import { ExplorePage } from "./{-$tab}.e2e.model";

const test = createTest({
  explorePage: ExplorePage,
  navigationBar: NavigationBar,
  appBar: AppBar,
});

test("the explore page opens the Live view", async ({ explorePage, navigationBar, appBar }) => {
  await explorePage.goto();
  await expect(navigationBar.getLink("Explore")).toBeVisible();
  await expect(appBar.title).toHaveText("KeycapLendar");
  const calendar = explorePage.getTab("calendar");
  await expect(calendar.tabLink).toHaveAttribute("aria-current", "page");
  await explorePage.getTab("live").select();
  await expect(calendar.tabLink).not.toHaveAttribute("aria-current", "page");
  await calendar.select();
});

test("application navigation updates the app bar title", async ({
  explorePage,
  navigationBar,
  appBar,
  page,
}) => {
  await explorePage.goto();
  await page.waitForLoadState("networkidle");
  await expect(appBar.title).not.toBeFocused();
  await navigationBar.getLink("Statistics").click();
  await expect(appBar.title).toHaveText("Statistics");
  await expect(appBar.title).toBeFocused();
  await navigationBar.getLink("Explore").click();
  await expect(appBar.title).toHaveText("KeycapLendar");
});

test("search is available from the navigation and by direct link", async ({
  explorePage,
  navigationBar,
  page,
}) => {
  await explorePage.goto();
  await navigationBar.getLink("Search").click();
  await expect(page).toHaveURL(/\/search\/?$/);
  await expect(navigationBar.getLink("Search")).toHaveAttribute("aria-current", "page");
  await expect(navigationBar.getLink("Explore")).not.toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("searchbox", { name: "Search keysets" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Find your next favourite keyset" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search keysets" })).toBeVisible();
  await expect(navigationBar.getLink("Search")).toHaveAttribute("aria-current", "page");
});
