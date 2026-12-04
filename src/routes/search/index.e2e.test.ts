import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { createTest, expect } from "#e2e/fixtures";

import { SearchPage } from "./index.e2e.model";

const test = createTest({ searchPage: SearchPage, navigationBar: NavigationBar, appBar: AppBar });

test("the search page shows an editable search bar in place of its app bar title", async ({
  searchPage,
  navigationBar,
  appBar,
  page,
}) => {
  await searchPage.goto();
  await page.waitForLoadState("networkidle");
  await expect(searchPage.search).toBeVisible();
  await expect(appBar.title).toHaveCount(0);
  await expect(searchPage.prompt).toBeVisible();
  await expect(page.getByText("Enter a keyset name in the search bar above.")).toBeVisible();

  await searchPage.search.fill("Peach");
  await expect(searchPage.search).toHaveValue("Peach");
  await expect(searchPage.noResults).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(searchPage.clear).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Sort", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Preferences" })).toBeFocused();

  await navigationBar.getLink("Statistics").click();
  await expect(appBar.title).toHaveText("Statistics");
  await expect(searchPage.search).toHaveCount(0);
});

test("a query shows the no-results state until it is cleared", async ({ searchPage, page }) => {
  await page.goto("/search?query=Peach");
  await page.waitForLoadState("networkidle");
  await expect(searchPage.search).toHaveValue("Peach");
  await expect(searchPage.noResults).toBeVisible();
  await expect(page.getByText("Try a different search.")).toBeVisible();

  await searchPage.search.fill("   ");
  await expect(searchPage.prompt).toBeVisible();
  await searchPage.search.fill("Cherry");
  await expect(searchPage.noResults).toBeVisible();
  await searchPage.clear.click();
  await expect(searchPage.prompt).toBeVisible();
});

test("browser back restores the search without saving an abandoned draft", async ({
  searchPage,
  page,
}) => {
  await page.goto("/search?query=Peach");
  await page.waitForLoadState("networkidle");
  await expect(searchPage.search).toHaveValue("Peach");
  // Editing the search replaces the current entry, so create a second same-page entry.
  await page.evaluate(() => history.pushState(null, "", "/search?query=Cherry"));
  await expect(searchPage.search).toHaveValue("Cherry");

  await searchPage.search.fill("Unfinished");
  await expect(page).toHaveURL(/query=Unfinished/);
  await page.goBack();
  await expect(searchPage.search).toHaveValue("Peach");
  await page.waitForTimeout(2200);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("keycaplendar.search-history")))
    .toBeNull();
});
