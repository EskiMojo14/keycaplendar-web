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

test("tab transitions work when the current URL has search parameters", async ({
  page,
  explorePage,
}) => {
  const transitions: Array<Array<string>> = [];
  page.on("console", (message) => {
    if (message.type() !== "debug" || !message.text().startsWith("tab-transition:")) return;
    transitions.push(message.text().slice("tab-transition:".length).split(","));
  });
  await page.addInitScript(() => {
    const startViewTransition = Element.prototype.startViewTransition;
    if (!startViewTransition) throw new Error("Element view transitions are not supported.");
    Element.prototype.startViewTransition = new Proxy(startViewTransition, {
      apply(target, thisArg, args) {
        const transition: ViewTransition = Reflect.apply(target, thisArg, args);
        console.debug(`tab-transition:${[...transition.types].join(",")}`);
        return transition;
      },
    });
  });
  await page.goto("/?view=filtered");
  await expect(page).toHaveURL(/\?view=filtered/);
  await explorePage.getTab("live").select();
  await expect
    .poll(() => transitions)
    .toContainEqual(expect.arrayContaining(["tabs-navigation", "tabs-forward"]));
  await page.goBack();
  await expect(page).toHaveURL(/\?view=filtered/);
  await expect
    .poll(() => transitions)
    .toContainEqual(expect.arrayContaining(["tabs-navigation", "tabs-backward"]));
});

test("filters remain available alongside the explore views", async ({
  explorePage,
  appBar,
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await explorePage.goto();
  const filters = appBar.banner.getByRole("button", { name: "Sort and filter" });
  await expect(appBar.banner.getByRole("button", { name: "Sort", exact: true })).toHaveCount(0);
  await filters.click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  await expect(sheet.getByRole("heading", { name: "Sort", exact: true })).toBeVisible();
  await expect(sheet.getByText("Sorting is coming soon.")).toBeVisible();
  await expect(sheet.getByRole("heading", { name: "Filters" })).toBeVisible();
  await expect(sheet.getByText("Filters are coming soon.")).toBeVisible();
  await explorePage.getTab("live").select();
  await expect(sheet).toBeVisible();
  await filters.click();
  await expect(sheet).toBeHidden();
  await filters.click();
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
});

test("the filters sheet closes with Escape on smaller screens", async ({
  explorePage,
  appBar,
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await explorePage.goto();
  const filters = appBar.banner.getByRole("button", { name: "Sort and filter" });
  await filters.click();
  const sheet = page.getByRole("dialog", { name: "Sort and filter" });
  await expect(sheet.getByText("Filters are coming soon.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(filters).toBeFocused();
});

test("leaving Explore closes the filters sheet", async ({ explorePage, navigationBar, page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await explorePage.goto();
  await page.getByRole("button", { name: "Sort and filter" }).click();
  await expect(page.getByRole("dialog", { name: "Sort and filter" })).toBeVisible();
  await navigationBar.getLink("Search").click();
  await navigationBar.getLink("Explore").click();
  await expect(page.getByRole("dialog", { name: "Sort and filter" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Sort and filter" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("a snackbar remains mounted when navigating between Search and Explore", async ({
  navigationBar,
  page,
}) => {
  await page.addInitScript(() => {
    // The original receiver is retained below.
    // oxlint-disable-next-line typescript/unbound-method
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "keycaplendar.search-history") throw new Error("Storage is unavailable");
      return setItem.call(this, key, value);
    };
  });
  await page.goto("/search");
  const search = page.getByRole("searchbox", { name: "Search keysets" });
  await search.fill("Peach");
  await search.press("Enter");
  await expect(page).toHaveURL((url) => url.searchParams.get("query") === "Peach");
  const message = page.getByText("Search history could not be saved or loaded on this device.");
  await expect(message).toBeVisible();
  const original = await message.elementHandle();
  if (!original) throw new Error("The snackbar was not rendered.");
  await navigationBar.getLink("Explore").click();
  await expect(page.getByRole("heading", { name: "Calendar is coming soon" })).toBeVisible();
  expect(await original.evaluate((element) => element.isConnected)).toBe(true);
  await expect(message).toBeVisible();
  await navigationBar.getLink("Search").click();
  expect(await original.evaluate((element) => element.isConnected)).toBe(true);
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
