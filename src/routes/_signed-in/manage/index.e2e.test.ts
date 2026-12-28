import * as crypto from "node:crypto";

import type { Page } from "@playwright/test";
import { http, HttpResponse } from "msw";

import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  supabaseFixtures,
} from "#e2e/fixtures";

import { DesignersPage } from "./data/designers/index.e2e.model";
import { ManufacturersPage } from "./data/manufacturers/index.e2e.model";
import { MaterialsPage } from "./data/materials/index.e2e.model";
import { ProfilesPage } from "./data/profiles/index.e2e.model";
import { RegionsPage } from "./data/regions/index.e2e.model";
import type { DataListPage } from "./data/route.e2e.model";
import { VendorsPage } from "./data/vendors/index.e2e.model";
import { ManagePage } from "./index.e2e.model";

const test = createTest({
  managePage: ManagePage,
  designersPage: DesignersPage,
  manufacturersPage: ManufacturersPage,
  profilesPage: ProfilesPage,
  vendorsPage: VendorsPage,
})
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

interface DataListSection {
  title: string;
  Model: new (page: Page) => DataListPage;
  endpoint: string;
}

const pages: Array<DataListSection> = [
  { title: "Profiles", Model: ProfilesPage, endpoint: "profiles" },
  { title: "Designers", Model: DesignersPage, endpoint: "rpc/designer_management_list" },
  { title: "Vendors", Model: VendorsPage, endpoint: "vendors" },
  { title: "Regions", Model: RegionsPage, endpoint: "regions" },
  { title: "Materials", Model: MaterialsPage, endpoint: "materials" },
  { title: "Manufacturers", Model: ManufacturersPage, endpoint: "manufacturers" },
];

for (const { title, Model, endpoint } of pages) {
  test(`${title} offers creation when the catalogue is empty`, async ({
    page,
    managePage,
    network,
  }) => {
    const dataPage = new Model(page);
    const url = `*/rest/v1/${endpoint}`;
    network.use(
      http.get(url, () => HttpResponse.json([])),
      http.post(url, () => HttpResponse.json([])),
    );

    await managePage.goto();
    await managePage.dataLink.click();
    await expect(page).toHaveURL(new ProfilesPage(page).url);
    await dataPage.tab.select();
    await expect(dataPage.emptyTitle).toBeVisible();
    await dataPage.search.fill("missing");
    await expect(dataPage.emptyTitle).toBeVisible();
    await expect(dataPage.noResults).toHaveCount(0);
    await dataPage.emptyAction.focus();
    await page.keyboard.press("Enter");
    const dialog = dataPage.createDialog;
    await expect(dialog.name).toBeVisible();
    await dialog.cancel.click();
    await expect(dialog.root).not.toBeVisible();
    await expect(dataPage.emptyAction).toBeFocused();
  });
}

test("data tabs support direct links and browser history", async ({
  page,
  designersPage,
  vendorsPage,
}) => {
  await designersPage.goto();
  const designersTab = designersPage.tab.tabLink;
  await expect(designersTab).toHaveAttribute("aria-current", "page");
  await vendorsPage.tab.tabLink.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(vendorsPage.url);
  await expect(vendorsPage.createButton).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(designersPage.url);
  await expect(designersTab).toHaveAttribute("aria-current", "page");
  await page.goForward();
  await expect(page).toHaveURL(vendorsPage.url);
});

test("data searches filter names, reset between tabs and restore from browser history", async ({
  page,
  profilesPage,
  designersPage,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const matchingName = `Café ${suffix}`;
  const otherName = `Other ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin
      .from("profiles")
      .delete()
      .in("name", [matchingName, otherName])
      .throwOnError();
    await supabaseAdmin
      .from("designers")
      .delete()
      .in("username", [matchingName, otherName])
      .throwOnError();
    await supabaseAdmin
      .from("vendors")
      .delete()
      .in("name", [matchingName, otherName])
      .throwOnError();
    await supabaseAdmin
      .from("regions")
      .delete()
      .in("name", [matchingName, otherName])
      .throwOnError();
    await supabaseAdmin
      .from("materials")
      .delete()
      .in("name", [matchingName, otherName])
      .throwOnError();
    await supabaseAdmin
      .from("manufacturers")
      .delete()
      .in("name", [matchingName, otherName])
      .throwOnError();
  });
  await supabaseAdmin
    .from("profiles")
    .insert([{ name: matchingName }, { name: otherName }])
    .throwOnError();
  await supabaseAdmin
    .from("designers")
    .insert([{ username: matchingName }, { username: otherName }])
    .throwOnError();
  await supabaseAdmin
    .from("vendors")
    .insert([
      { name: matchingName, country: "GB" },
      { name: otherName, country: "GB" },
    ])
    .throwOnError();
  await supabaseAdmin
    .from("regions")
    .insert([{ name: matchingName }, { name: otherName }])
    .throwOnError();
  await supabaseAdmin
    .from("materials")
    .insert([{ name: matchingName }, { name: otherName }])
    .throwOnError();
  await supabaseAdmin
    .from("manufacturers")
    .insert([{ name: matchingName }, { name: otherName }])
    .throwOnError();

  const query = `CAFE ${suffix}`;
  await page.goto(`${profilesPage.url}?query=${encodeURIComponent(query)}`);
  await expect(profilesPage.search).toHaveValue(query);
  await expect(profilesPage.getText(matchingName)).toBeVisible();
  await expect(profilesPage.getText(otherName)).toHaveCount(0);

  await designersPage.tab.select();
  await page.goBack();
  await expect(profilesPage.search).toHaveValue(query);
  await expect(profilesPage.getText(matchingName)).toBeVisible();
  await page.goForward();

  for (const { title, Model } of pages.slice(1)) {
    await test.step(title, async () => {
      const dataPage = new Model(page);
      if (title !== "Designers") await dataPage.tab.select();
      await expect(dataPage.search).toHaveValue("");
      await dataPage.search.fill(otherName);
      await expect(dataPage.getText(otherName)).toBeVisible();
      await dataPage.search.clear();
      await dataPage.search.pressSequentially(query);
      await expect(dataPage.search).toHaveValue(query);
      await expect(dataPage.getText(matchingName)).toBeVisible();
      await expect(dataPage.getText(otherName)).toHaveCount(0);
      await expect.poll(() => new URL(page.url()).searchParams.get("query")).toBe(query);
      await dataPage.search.fill(`missing-${suffix}`);
      await expect(dataPage.noResults).toBeVisible();
      await dataPage.clearSearch.click();
      await expect(dataPage.search).toHaveValue("");
      await dataPage.search.fill(otherName);
      await expect(dataPage.getText(otherName)).toBeVisible();
    });
  }
});

for (const { title, Model } of pages) {
  test(`${title} loads more results and searches the complete catalogue`, async ({
    page,
    managePage,
    network,
  }) => {
    const names = Array.from(
      { length: 120 },
      (_, index) => `Entry ${String(index).padStart(3, "0")}`,
    );
    const created_at = "2026-01-01T00:00:00Z";
    network.use(
      http.get("*/rest/v1/profiles", () =>
        HttpResponse.json(
          names.map((name) => ({ name, created_at, cherry: false, keysets: [{ count: 0 }] })),
        ),
      ),
      http.post("*/rest/v1/rpc/designer_management_list", () =>
        HttpResponse.json(
          names.map((username) => ({ username, created_at, keyset_count: 0, can_delete: true })),
        ),
      ),
      http.get("*/rest/v1/vendors", () =>
        HttpResponse.json(
          names.map((name) => ({ name, created_at, country: null, listings: [{ count: 0 }] })),
        ),
      ),
      http.get("*/rest/v1/regions", () =>
        HttpResponse.json(
          names.map((name) => ({ name, created_at, listing_regions: [{ count: 0 }] })),
        ),
      ),
      http.get("*/rest/v1/materials", () =>
        HttpResponse.json(
          names.map((name) => ({
            name,
            created_at,
            keysets: [{ count: 0 }],
            profiles: [{ count: 0 }],
          })),
        ),
      ),
      http.get("*/rest/v1/manufacturers", () =>
        HttpResponse.json(
          names.map((name) => ({
            name,
            created_at,
            keysets: [{ count: 0 }],
            profiles: [{ count: 0 }],
          })),
        ),
      ),
    );
    await page.addInitScript(() => {
      Object.defineProperty(window, "IntersectionObserver", { value: undefined });
    });
    await managePage.goto();
    await managePage.dataLink.click();
    const dataPage = new Model(page);
    if (title !== "Profiles") await dataPage.tab.select();
    await expect(dataPage.getText("Entry 047")).toBeVisible();
    await expect(dataPage.getText("Entry 048")).toHaveCount(0);
    await dataPage.loadMore.click();
    await expect(dataPage.getText("Entry 048")).toBeVisible();
    await dataPage.loadMore.focus();
    await page.keyboard.press("Enter");
    await expect(dataPage.getText("Entry 119")).toBeVisible();
    await expect(dataPage.allResultsLoaded).toBeFocused();
    await expect(dataPage.allResultsLoaded).toBeDisabled();
    await dataPage.search.fill("Entry 119");
    await expect(dataPage.getText("Entry 119")).toBeVisible();
    await expect(dataPage.loadMore).toHaveCount(0);
    await dataPage.search.clear();
    await expect(dataPage.getText("Entry 048")).toHaveCount(0);
  });
}

test("scrolling near the end loads more data automatically", async ({
  managePage,
  designersPage,
  network,
}) => {
  const designers = Array.from({ length: 100 }, (_, index) => ({
    username: `Designer ${String(index).padStart(3, "0")}`,
    created_at: "2026-01-01T00:00:00Z",
    keyset_count: 0,
    can_delete: true,
  }));
  network.use(
    http.post("*/rest/v1/rpc/designer_management_list", () => HttpResponse.json(designers)),
  );
  await managePage.goto();
  await managePage.dataLink.click();
  await designersPage.tab.select();
  await expect(designersPage.getText("Designer 047")).toBeVisible();
  await expect(designersPage.getText("Designer 048")).toHaveCount(0);
  await designersPage.loadMore.scrollIntoViewIfNeeded();
  await expect(designersPage.getText("Designer 048")).toBeVisible();
});

test("the current data tab is visible on a narrow screen", async ({ page, manufacturersPage }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await manufacturersPage.goto();
  const manufacturers = manufacturersPage.tab.tabLink;
  await expect(manufacturers).toHaveAttribute("aria-current", "page");
  await expect(manufacturers).toBeInViewport({ ratio: 1 });
  const profiles = manufacturersPage.getTab("profiles").tabLink;
  await manufacturersPage.tabs.hover();
  await page.mouse.wheel(-800, 0);
  await expect(profiles).toBeInViewport({ ratio: 1 });
  await expect(manufacturers).not.toBeInViewport();
  await profiles.click();
  await expect(profiles).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(manufacturers).toHaveAttribute("aria-current", "page");
  await expect(manufacturers).toBeInViewport({ ratio: 1 });
});
