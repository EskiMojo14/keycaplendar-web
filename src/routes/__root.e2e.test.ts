import { ExplorePage } from "#/routes/(keysets)/(explore)/{-$tab}.e2e.model";
import { SearchPage } from "#/routes/(keysets)/search/index.e2e.model";
import { StatisticsPage } from "#/routes/statistics/route.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedOwnKeyset,
  supabaseFixtures,
} from "#e2e/fixtures";
import { signInWithLocalEmail } from "#e2e/fixtures/local-sign-in";

import * as copy from "./-copy";
import { NotFoundPage } from "./__root.e2e.model";

const test = createTest({
  notFoundPage: NotFoundPage,
  explorePage: ExplorePage,
  searchPage: SearchPage,
  statisticsPage: StatisticsPage,
  navigationBar: NavigationBar,
  appBar: AppBar,
}).extend(supabaseFixtures);
const authenticatedTest = test.extend(authenticationFixtures);
const roleTest = authenticatedTest.extend(databaseFixtures);

test("catalogue FABs are hidden when signed out", async ({ page, supabaseAdmin, testStack }) => {
  const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Add keyset", exact: true })).toBeHidden();
  await page.goto(`/keysets/${keyset.id}`);
  await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit keyset" })).toBeHidden();
});

authenticatedTest(
  "catalogue FABs are hidden for ordinary accounts",
  async ({ page, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto("/");
    await expect(page.getByRole("link", { name: "Add keyset", exact: true })).toBeHidden();
    await page.goto(`/keysets/${keyset.id}`);
    await expect(page.getByRole("button", { name: "Favourite", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Edit keyset" })).toBeHidden();
  },
);

test("editor routes require sign-in and preserve the requested destination", async ({
  page,
  supabaseAdmin,
  testStack,
}) => {
  const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
  for (const path of ["/manage/keysets/create", `/manage/keysets/edit/${keyset.id}`]) {
    await page.goto(path);
    await expect(page).toHaveURL(
      (url) => url.pathname === "/sign-in" && url.searchParams.get("redirect") === path,
    );
    await expect(page.getByRole("textbox", { name: "Colourway" })).toBeHidden();
  }
});

authenticatedTest(
  "editor routes redirect ordinary accounts to Explore",
  async ({ page, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    for (const path of ["/manage/keysets/create", `/manage/keysets/edit/${keyset.id}`]) {
      await page.goto(path);
      await expect(page).toHaveURL("/");
      await expect(page.getByRole("textbox", { name: "Colourway" })).toBeHidden();
    }
  },
);

for (const role of ["editor", "admin"] as const) {
  roleTest(
    `catalogue FABs follow the ${role} role and responsive layout`,
    async ({ page, searchPage, localDatabase, testUser, supabaseAdmin, testStack }) => {
      const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
      async function revoke() {
        await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = ${role}`;
      }
      await using cleanup = new AsyncDisposableStack();
      cleanup.defer(revoke);
      await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, ${role})`;
      const add = page.getByRole("link", { name: "Add keyset", exact: true });
      const edit = page.getByRole("link", { name: "Edit keyset" });

      await page.goto("/");
      await expect(add).toBeVisible();
      await using originalAdd = await add.elementHandle();
      await page.getByRole("link", { name: "Search", exact: true }).click();
      await expect(add).toBeVisible();
      expect(await add.evaluate((element, original) => element === original, originalAdd)).toBe(
        true,
      );
      await expect(add).toHaveAttribute("href", "/manage/keysets/create");
      // Search takes focus once it opens, which would otherwise move it off the link.
      await expect(searchPage.search).toBeFocused();
      await add.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL("/manage/keysets/create");
      await expect(page.getByRole("textbox", { name: "Colourway" })).toBeEmpty();
      await expect(add).toBeHidden();
      await expect(
        page
          .getByRole("toolbar", { name: "Edit history" })
          .getByRole("button", { name: "Save keyset" }),
      ).toBeVisible();
      await page.reload();
      await expect(page.getByRole("textbox", { name: "Colourway" })).toBeEmpty();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
      await page.getByRole("textbox", { name: "Colourway" }).fill("Retro");
      const addProfile = page.getByRole("button", { name: "Create profile" });
      await addProfile.click();
      await expect(page.getByRole("textbox", { name: "Name" })).toBeVisible();
      await page.getByRole("button", { name: "Cancel" }).click();
      await expect(addProfile).toBeFocused();
      await expect(page.getByRole("textbox", { name: "Colourway" })).toHaveValue("Retro");
      await page.goto("/not-a-page");
      await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
      await expect(add).toBeHidden();
      await page.goto(`/keysets/${keyset.id}`);
      await expect(page.getByRole("button", { name: "Favourite", exact: true })).toBeVisible();
      await expect(add).toBeVisible();
      await expect(edit).toBeVisible();
      await expect(edit).toHaveAttribute("href", `/manage/keysets/edit/${keyset.id}`);

      await page.setViewportSize({ width: 390, height: 844 });
      await expect(add).toBeHidden();
      await expect(edit).toBeVisible();
      await edit.click();
      await expect(page).toHaveURL(`/manage/keysets/edit/${keyset.id}`);
      await expect(page.getByRole("textbox", { name: "Colourway" })).toHaveValue(keyset.colorway);
      await expect(page.getByRole("combobox", { name: "Profile" })).toHaveValue(keyset.profile);
      await expect(page.getByRole("combobox", { name: "Designers" })).toHaveValue(
        keyset.designers.join(", "),
      );
      await expect(
        page
          .getByRole("toolbar", { name: "Edit history" })
          .getByRole("button", { name: "Save keyset" }),
      ).toBeVisible();
      await expect(page.getByRole("link", { name: "Explore", exact: true })).toBeHidden();
      await page.reload();
      await expect(page.getByRole("textbox", { name: "Colourway" })).toHaveValue(keyset.colorway);
      await revoke();
      await page.reload();
      await expect(page).toHaveURL("/");
      await expect(edit).toBeHidden();
      await page.goto("/");
      await expect(add).toBeHidden();
    },
  );
}

authenticatedTest(
  "an account dialog closed by signing out in another tab stays closed after signing back in",
  async ({ page, context, appBar, testUser }) => {
    await page.goto("/");
    await appBar.accountButton.click();
    await appBar.deleteAccount.click();
    await expect(appBar.deleteAccountDialog).toBeVisible();

    const otherPage = await context.newPage();
    const otherAppBar = new AppBar(otherPage);
    await otherPage.goto("/");
    await otherAppBar.accountButton.click();
    await otherAppBar.signOut.click();
    await expect(appBar.signIn).toBeAttached();
    await expect(appBar.deleteAccountDialog).toBeHidden();

    await signInWithLocalEmail(otherPage, testUser.email);
    await expect(appBar.signOut).toBeAttached();
    await expect(appBar.deleteAccountDialog).toBeHidden();
  },
);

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

test("returning to an unknown page under a pane route keeps its main region and footer", async ({
  notFoundPage,
  statisticsPage,
  navigationBar,
  page,
}) => {
  await page.goto("/statistics/not-a-view");
  await expect(notFoundPage.heading).toBeVisible();
  await navigationBar.getLink(copy.navigation.statistics).click();
  await expect(statisticsPage.tabs).toBeVisible();
  await page.goBack();
  await expect(notFoundPage.main).toContainText(copy.fallback.notFound.title);
  await expect(notFoundPage.footer).toBeVisible();
});

test("the system contrast preference follows the browser's contrast setting", async ({ page }) => {
  await page.emulateMedia({ contrast: "more" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "system");
  const primary = () =>
    page.evaluate(() => getComputedStyle(document.body).getPropertyValue("--md-sys-color-primary"));
  expect(await primary()).toMatch(
    /^(?:light-dark\(rgb\(0 41 37\), rgb\(161 245 231\)\)|light-dark\(#002925,#a1f5e7\))$/,
  );
  await page.emulateMedia({ contrast: "no-preference" });
  expect(await primary()).toMatch(
    /^(?:light-dark\(rgb\(0 107 97\), rgb\(130 213 200\)\)|light-dark\(#006b61,#82d5c8\))$/,
  );
});
