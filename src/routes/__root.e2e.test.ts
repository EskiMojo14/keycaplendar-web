import { ExplorePage } from "#/routes/(keysets)/(explore)/{-$tab}.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import { authenticationFixtures, createTest, databaseFixtures, expect } from "#e2e/fixtures";
import { katLich } from "#test/common/fixtures/keysets";

import { NotFoundPage } from "./__root.e2e.model";

const test = createTest({
  notFoundPage: NotFoundPage,
  explorePage: ExplorePage,
  appBar: AppBar,
});
const authenticatedTest = test.extend(authenticationFixtures);
const roleTest = authenticatedTest.extend(databaseFixtures);

test("catalogue FABs are hidden when signed out", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Add keyset", exact: true })).toBeHidden();
  await page.goto(`/keysets/${katLich.id}`);
  await expect(page.getByRole("heading", { name: "KAT Lich", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit keyset" })).toBeHidden();
});

authenticatedTest("catalogue FABs are hidden for ordinary accounts", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Add keyset", exact: true })).toBeHidden();
  await page.goto(`/keysets/${katLich.id}`);
  await expect(page.getByRole("button", { name: "Favourite", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit keyset" })).toBeHidden();
});

for (const role of ["editor", "admin"] as const) {
  roleTest(
    `catalogue FABs follow the ${role} role and responsive layout`,
    async ({ page, localDatabase, testUser }) => {
      async function revoke() {
        await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = ${role}`;
      }
      await using cleanup = new AsyncDisposableStack();
      cleanup.defer(revoke);
      await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, ${role})`;
      const add = page.getByRole("button", { name: "Add keyset", exact: true });
      const edit = page.getByRole("button", { name: "Edit keyset" });

      await page.goto("/");
      await expect(add).toBeVisible();
      await page.goto("/not-a-page");
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(add).toBeHidden();
      await page.goto(`/keysets/${katLich.id}`);
      await expect(page.getByRole("button", { name: "Favourite", exact: true })).toBeVisible();
      await expect(add).toBeVisible();
      await expect(edit).toBeVisible();

      await page.setViewportSize({ width: 390, height: 844 });
      await expect(add).toBeHidden();
      await expect(edit).toBeVisible();
      await revoke();
      await page.reload();
      await expect(page.getByRole("button", { name: "Favourite", exact: true })).toBeVisible();
      await expect(edit).toBeHidden();
      await page.goto("/");
      await expect(add).toBeHidden();
    },
  );
}

test("an unknown page hides the app bar and offers a way home", async ({
  notFoundPage,
  explorePage,
  appBar,
  page,
}) => {
  await notFoundPage.goto();
  await expect(notFoundPage.heading).toBeVisible();
  await expect(appBar.banner).toBeHidden();
  await page.waitForLoadState("networkidle");
  await notFoundPage.goHome.click();
  await expect(page).toHaveURL((url) => explorePage.matchesUrl(url));
  await expect(appBar.title).toHaveText("KeycapLendar");
  await page.goBack();
  await expect(notFoundPage.heading).toBeVisible();
  await expect(appBar.banner).toBeHidden();
});

test("an invalid statistics tab shows the not-found page", async ({ notFoundPage, page }) => {
  await page.goto("/statistics/not-a-tab");
  await expect(notFoundPage.heading).toBeVisible();
});

test("the system contrast preference follows the browser's contrast setting", async ({ page }) => {
  await page.emulateMedia({ contrast: "more" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "system");
  const primary = () =>
    page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--md-sys-color-primary"));
  expect(await primary()).toMatch(
    /^(?:light-dark\(rgb\(0 51 45\), rgb\(175 255 242\)\)|light-dark\(#00332d,#affff2\))$/,
  );
  await page.emulateMedia({ contrast: "no-preference" });
  expect(await primary()).toMatch(
    /^(?:light-dark\(rgb\(0 106 96\), rgb\(130 213 200\)\)|light-dark\(#006a60,#82d5c8\))$/,
  );
});
