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
    await page.getByRole("link", { name: new RegExp(title) }).click();
    await expect(
      page.getByRole("heading", { name: `No ${title.toLowerCase()} yet` }),
    ).toBeVisible();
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
