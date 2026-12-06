import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  supabaseFixtures,
} from "#e2e/fixtures";

const test = createTest({ navigationBar: NavigationBar, appBar: AppBar });
const adminTest = test
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

adminTest("Admin opens the Users page by default", async ({ page, navigationBar, appBar }) => {
  await page.goto("/");
  const adminLink = navigationBar.getLink("Admin");
  await expect(adminLink).toBeVisible();
  await adminLink.click();
  await expect(page).toHaveURL("/admin/users");
  await expect(adminLink).toHaveAttribute("aria-current", "page");
  await expect(appBar.title).toHaveCount(0);
  const adminTabs = page.getByRole("navigation", { name: "Admin sections" });
  const usersTab = adminTabs.getByRole("link", { name: "Users" });
  await expect(usersTab).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("button", { name: "Sort users" })).toBeVisible();
  await expect(page.getByText("User management is coming soon")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.reload();
  await expect(page.getByText("User management is coming soon")).toBeVisible();
});

adminTest("role filters survive refresh and are removed when cleared", async ({ page }) => {
  await page.goto("/admin/users");
  const designerFilter = page.getByRole("button", { name: "Designer", exact: true });

  await designerFilter.click();
  await expect(page).toHaveURL(/filter=/);
  await expect(designerFilter).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  await expect(designerFilter).toHaveAttribute("aria-pressed", "true");

  await designerFilter.click();
  await expect(page).not.toHaveURL(/filter=/);
  await expect(designerFilter).toHaveAttribute("aria-pressed", "false");
});

adminTest("sort choices persist and preserve the search and role filters", async ({ page }) => {
  await page.goto("/admin/users");
  await page.getByRole("searchbox", { name: "Search users" }).fill("Alex");
  await page.getByRole("button", { name: "Designer", exact: true }).click();
  await page.getByRole("button", { name: "Sort users" }).click();
  const sortBy = page.getByRole("combobox", { name: "Sort by" });
  await expect(sortBy).toHaveValue("Last sign-in");
  await expect(page.getByRole("button", { name: "Newest" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await sortBy.click();
  await page.getByRole("option", { name: "Name", exact: true }).click();
  await expect(page.getByRole("button", { name: "A-Z" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Z-A" }).click();
  await expect(page).toHaveURL(/sortBy=name/);
  await expect(page.getByRole("button", { name: "Z-A" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search users" })).toHaveValue("Alex");
  await expect(page.getByRole("button", { name: "Designer", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Sort users" }).click();
  await expect(sortBy).toHaveValue("Name");
  await expect(page.getByRole("button", { name: "Z-A" })).toHaveAttribute("aria-pressed", "true");
  await sortBy.click();
  await page.getByRole("option", { name: "Created at" }).click();
  await expect(page.getByRole("button", { name: "Newest" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
