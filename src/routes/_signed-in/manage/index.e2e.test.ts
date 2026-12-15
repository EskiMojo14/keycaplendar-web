import * as crypto from "node:crypto";

import { http, HttpResponse } from "msw";

import {
  adminFixtures,
  authenticationFixtures,
  databaseFixtures,
  expect,
  supabaseFixtures,
  test as base,
} from "#e2e/fixtures";

const test = base
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

const pages = [
  { title: "Profiles", item: "profile", endpoint: "profiles" },
  { title: "Designers", item: "designer", endpoint: "rpc/designer_management_list" },
  { title: "Vendors", item: "vendor", endpoint: "vendors" },
  { title: "Materials", item: "material", endpoint: "materials" },
  { title: "Manufacturers", item: "manufacturer", endpoint: "manufacturers" },
];

for (const { title, item, endpoint } of pages) {
  test(`${title} offers creation when the catalogue is empty`, async ({ page, network }) => {
    const url = `*/rest/v1/${endpoint}`;
    network.use(
      http.get(url, () => HttpResponse.json([])),
      http.post(url, () => HttpResponse.json([])),
    );

    await page.goto("/manage");
    await page.getByRole("link", { name: "Data", exact: true }).click();
    await expect(page).toHaveURL("/manage/data/profiles");
    await page
      .getByRole("navigation", { name: "Data management" })
      .getByRole("link", { name: title })
      .click();
    await expect(page).toHaveURL(`/manage/data/${title.toLowerCase()}`);
    await expect(
      page.getByRole("heading", { name: `No ${title.toLowerCase()} yet` }),
    ).toBeVisible();
    await page.getByRole("searchbox", { name: `Search ${title.toLowerCase()}` }).fill("missing");
    await expect(
      page.getByRole("heading", { name: `No ${title.toLowerCase()} yet` }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "No matching results" })).toHaveCount(0);
    const add = page.getByRole("button", { name: `Add a ${item}` });
    await add.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("alertdialog", { name: `Create ${item}` });
    await expect(dialog.getByRole("textbox", { name: "Name" })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).not.toBeVisible();
    await expect(add).toBeFocused();
  });
}

test("data tabs support direct links and browser history", async ({ page }) => {
  await page.goto("/manage/data/designers");
  const tabs = page.getByRole("navigation", { name: "Data management" });
  await expect(tabs.getByRole("link", { name: "Designers" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await tabs.getByRole("link", { name: "Vendors" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/manage/data/vendors");
  await expect(page.getByRole("button", { name: "Create vendor" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/manage/data/designers");
  await expect(tabs.getByRole("link", { name: "Designers" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.goForward();
  await expect(page).toHaveURL("/manage/data/vendors");
});

test("data searches filter names, reset between tabs and restore from browser history", async ({
  page,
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
    .from("materials")
    .insert([{ name: matchingName }, { name: otherName }])
    .throwOnError();
  await supabaseAdmin
    .from("manufacturers")
    .insert([{ name: matchingName }, { name: otherName }])
    .throwOnError();

  const query = `CAFE ${suffix}`;
  await page.goto(`/manage/data/profiles?query=${encodeURIComponent(query)}`);
  const tabs = page.getByRole("navigation", { name: "Data management" });
  const profileSearch = page.getByRole("searchbox", { name: "Search profiles" });
  await expect(profileSearch).toHaveValue(query);
  await expect(page.getByText(matchingName, { exact: true })).toBeVisible();
  await expect(page.getByText(otherName, { exact: true })).toHaveCount(0);

  await tabs.getByRole("link", { name: "Designers" }).click();
  await expect(page).toHaveURL("/manage/data/designers");
  await page.goBack();
  await expect(profileSearch).toHaveValue(query);
  await expect(page.getByText(matchingName, { exact: true })).toBeVisible();
  await page.goForward();

  for (const title of ["Designers", "Vendors", "Materials", "Manufacturers"]) {
    if (title !== "Designers") await tabs.getByRole("link", { name: title }).click();
    const search = page.getByRole("searchbox", { name: `Search ${title.toLowerCase()}` });
    await expect(search).toHaveValue("");
    await search.fill(otherName);
    await expect(page.getByText(otherName, { exact: true })).toBeVisible();
    await search.clear();
    await search.pressSequentially(query);
    await expect(search).toHaveValue(query);
    await expect(page.getByText(matchingName, { exact: true })).toBeVisible();
    await expect(page.getByText(otherName, { exact: true })).toHaveCount(0);
    await expect.poll(() => new URL(page.url()).searchParams.get("query")).toBe(query);
    await search.fill(`missing-${suffix}`);
    await expect(page.getByRole("heading", { name: "No matching results" })).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(search).toHaveValue("");
    await search.fill(otherName);
    await expect(page.getByText(otherName, { exact: true })).toBeVisible();
  }
});

test("each data list loads more results and searches the complete catalogue", async ({
  page,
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
  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  const tabs = page.getByRole("navigation", { name: "Data management" });
  for (const { title } of pages) {
    if (title !== "Profiles") await tabs.getByRole("link", { name: title }).click();
    const search = page.getByRole("searchbox", { name: `Search ${title.toLowerCase()}` });
    await expect(page.getByText("Entry 047", { exact: true })).toBeVisible();
    await expect(page.getByText("Entry 048", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Load more results" }).click();
    await expect(page.getByText("Entry 048", { exact: true })).toBeVisible();
    const loadMore = page.getByRole("button", { name: "Load more results" });
    await loadMore.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Entry 119", { exact: true })).toBeVisible();
    const complete = page.getByRole("button", { name: "All results loaded" });
    await expect(complete).toBeFocused();
    await expect(complete).toBeDisabled();
    await search.fill("Entry 119");
    await expect(page.getByText("Entry 119", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Load more results" })).toHaveCount(0);
    await search.clear();
    await expect(page.getByText("Entry 048", { exact: true })).toHaveCount(0);
  }
});

test("scrolling near the end loads more data automatically", async ({ page, network }) => {
  const designers = Array.from({ length: 100 }, (_, index) => ({
    username: `Designer ${String(index).padStart(3, "0")}`,
    created_at: "2026-01-01T00:00:00Z",
    keyset_count: 0,
    can_delete: true,
  }));
  network.use(
    http.post("*/rest/v1/rpc/designer_management_list", () => HttpResponse.json(designers)),
  );
  await page.goto("/manage");
  await page.getByRole("link", { name: "Data", exact: true }).click();
  await page.getByRole("link", { name: "Designers", exact: true }).click();
  await expect(page.getByText("Designer 047", { exact: true })).toBeVisible();
  await expect(page.getByText("Designer 048", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Load more results" }).scrollIntoViewIfNeeded();
  await expect(page.getByText("Designer 048", { exact: true })).toBeVisible();
});

test("the current data tab is visible on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/manage/data/manufacturers");
  const tabs = page.getByRole("navigation", { name: "Data management" });
  const manufacturers = tabs.getByRole("link", { name: "Manufacturers" });
  await expect(manufacturers).toHaveAttribute("aria-current", "page");
  await expect(manufacturers).toBeInViewport({ ratio: 1 });
  const profiles = tabs.getByRole("link", { name: "Profiles" });
  await tabs.hover();
  await page.mouse.wheel(-800, 0);
  await expect(profiles).toBeInViewport({ ratio: 1 });
  await expect(manufacturers).not.toBeInViewport();
  await profiles.click();
  await expect(profiles).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(manufacturers).toHaveAttribute("aria-current", "page");
  await expect(manufacturers).toBeInViewport({ ratio: 1 });
});
