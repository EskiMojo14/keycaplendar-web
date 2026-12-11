import { randomUUID } from "node:crypto";

import { http, HttpResponse } from "msw";

import {
  adminFixtures,
  authenticationFixtures,
  databaseFixtures,
  expect,
  test as base,
} from "#e2e/fixtures";

const test = base.extend(authenticationFixtures).extend(databaseFixtures).extend(adminFixtures);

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
  localDatabase,
  testStack,
}) => {
  const suffix = randomUUID();
  const matchingName = `Café ${suffix}`;
  const otherName = `Other ${suffix}`;
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM public.profiles WHERE name IN (${matchingName}, ${otherName})`;
    await localDatabase.sql`DELETE FROM public.designers WHERE username IN (${matchingName}, ${otherName})`;
    await localDatabase.sql`DELETE FROM public.vendors WHERE name IN (${matchingName}, ${otherName})`;
    await localDatabase.sql`DELETE FROM public.materials WHERE name IN (${matchingName}, ${otherName})`;
    await localDatabase.sql`DELETE FROM public.manufacturers WHERE name IN (${matchingName}, ${otherName})`;
  });
  await localDatabase.sql`INSERT INTO public.profiles (name) VALUES (${matchingName}), (${otherName})`;
  await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${matchingName}), (${otherName})`;
  await localDatabase.sql`INSERT INTO public.vendors (name, country) VALUES (${matchingName}, 'GB'), (${otherName}, 'GB')`;
  await localDatabase.sql`INSERT INTO public.materials (name) VALUES (${matchingName}), (${otherName})`;
  await localDatabase.sql`INSERT INTO public.manufacturers (name) VALUES (${matchingName}), (${otherName})`;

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
    await expect(page.getByText(otherName, { exact: true })).toBeVisible();
    await search.pressSequentially(query);
    await expect(search).toHaveValue(query);
    await expect(page.getByText(matchingName, { exact: true })).toBeVisible();
    await expect(page.getByText(otherName, { exact: true })).toHaveCount(0);
    await expect.poll(() => new URL(page.url()).searchParams.get("query")).toBe(query);
    await search.fill(`missing-${suffix}`);
    await expect(page.getByRole("heading", { name: "No matching results" })).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(search).toHaveValue("");
    await expect(page.getByText(otherName, { exact: true })).toBeVisible();
  }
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
