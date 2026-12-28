import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import type { KeysetResultsSearch } from "./search";
import { KeysetResultsSort } from "./sort";

test("changing the direction keeps a grouping whose navigation is still pending", async () => {
  const search: KeysetResultsSearch = { sortBy: "name", sortDir: "asc", groupBy: undefined };
  let latest = search;
  await page.renderWithProviders(
    <KeysetResultsSort
      search={search}
      onSearchChange={async (update) => {
        latest = { ...latest, ...update(latest) };
      }}
    />,
  );
  await page.getByRole("button", { name: "Sort", exact: true }).click();
  await page.getByRole("combobox", { name: "Group by" }).click();
  await page.getByRole("option", { name: "Vendor", exact: true }).click();
  await page.getByRole("button", { name: "Z-A" }).click();
  expect(latest).toEqual({ sortBy: "name", sortDir: "desc", groupBy: "vendor" });

  await page.getByRole("combobox", { name: "Sort by" }).click();
  await page.getByRole("option", { name: "Designer", exact: true }).click();
  expect(latest).toEqual({ sortBy: "designer", sortDir: "asc", groupBy: undefined });
});
