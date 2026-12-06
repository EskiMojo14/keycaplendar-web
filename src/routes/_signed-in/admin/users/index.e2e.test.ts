import { randomUUID } from "node:crypto";

import { http, HttpResponse, passthrough } from "msw";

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

adminTest(
  "Admin opens the Users page by default",
  async ({ page, navigationBar, appBar, testUser }) => {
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
    await expect(page.getByRole("list", { name: "Users" }).getByText(testUser.email)).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await page.reload();
    await expect(page.getByRole("list", { name: "Users" }).getByText(testUser.email)).toBeVisible();
  },
);

adminTest(
  "users can be searched, filtered, paged and assigned access",
  async ({ page, localDatabase, testStack }) => {
    const prefix = `list-${randomUUID()}`;
    const designer = `${prefix}-designer`;
    testStack.defer(async () => {
      await localDatabase.query("DELETE FROM auth.users WHERE email LIKE $1", [
        `${prefix}-%@example.com`,
      ]);
      await localDatabase.query("DELETE FROM public.designers WHERE username = $1", [designer]);
    });
    const inserted = await localDatabase.query<{ id: string; email: string }>(
      `INSERT INTO auth.users (id, email, raw_user_meta_data)
     SELECT gen_random_uuid(), $1 || '-' || lpad(n::text, 2, '0') || '@example.com',
       jsonb_build_object('name', 'List user ' || lpad(n::text, 2, '0'))
     FROM generate_series(1, 52) AS n
     RETURNING id, email`,
      [prefix],
    );
    await localDatabase.query("INSERT INTO public.designers (username) VALUES ($1)", [designer]);
    const target = inserted.rows.find((row) => row.email === `${prefix}-01@example.com`);
    if (!target) throw new Error("Missing test user.");

    await page.goto("/admin/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(prefix);
    await page.getByRole("button", { name: "Sort users" }).click();
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Name", exact: true }).click();
    await page.getByRole("button", { name: "Sort users" }).click();
    await expect(page.getByText("List user 01", { exact: true })).toBeVisible();
    await expect(page.getByText("List user 51", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Load more" }).click();
    await expect(page.getByText("List user 52", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Editor access for List user 01" }).click();
    await page.getByRole("button", { name: "Grant editor access", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Editor access for List user 01" }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Editor", exact: true }).click();
    await expect(page.getByText("List user 01", { exact: true })).toBeVisible();
    await expect(page.getByText("List user 02", { exact: true })).toHaveCount(0);
    await page.getByText("List user 01", { exact: true }).click();
    await page.getByRole("combobox", { name: "Designer record" }).click();
    await page.getByRole("option", { name: designer, exact: true }).click();
    await expect
      .poll(async () => {
        const result = await localDatabase.query<{ designer_username: string }>(
          "SELECT designer_username FROM private.designer_users WHERE auth_user_id = $1",
          [target.id],
        );
        return result.rows[0]?.designer_username;
      })
      .toBe(designer);
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Editor access for List user 01" }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByText("List user 01", { exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Designer record" })).toHaveValue(designer);
  },
);

adminTest(
  "failed searches show an error and can be retried",
  async ({ page, network, testUser }) => {
    await page.goto("/admin/users");
    await expect(page.getByRole("list", { name: "Users" }).getByText(testUser.email)).toBeVisible();
    let unavailable = true;
    network.use(
      http.post("*/rest/v1/rpc/admin_users", () =>
        unavailable
          ? HttpResponse.json({ message: "Unavailable" }, { status: 503 })
          : passthrough(),
      ),
    );
    await page.getByRole("searchbox", { name: "Search users" }).fill("no-such-list-user");
    await expect(page.getByRole("heading", { name: "Could not load users" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("list", { name: "Users" })).toHaveCount(0);
    unavailable = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
  },
);

adminTest("search remains editable while results load", async ({ page, network }) => {
  await page.goto("/admin/users");
  network.use(
    http.post("*/rest/v1/rpc/admin_users", async () => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return passthrough();
    }),
  );
  const search = page.getByRole("searchbox", { name: "Search users" });
  await search.pressSequentially("Alex");
  await expect(search).toHaveValue("Alex");
  await expect(page).toHaveURL(/query=Alex/);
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
