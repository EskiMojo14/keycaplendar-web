import * as crypto from "node:crypto";

import { QueryClient } from "@tanstack/react-query";
import * as v from "valibot";

import { ExplorePage } from "#/routes/(keysets)/(explore)/{-$tab}.e2e.model";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { favouriteKeysetsOptions, keysetSearchOptions } from "#/routes/(keysets)/search/-queries";
import { SignInPage } from "#/routes/sign-in.e2e.model";
import { StatisticsPage } from "#/routes/statistics/$tab.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  authenticationFixtures,
  createTest,
  expect,
  seedKeysets,
  supabaseFixtures,
  testUserFixtures,
} from "#e2e/fixtures";
import { signInWithLocalEmail } from "#e2e/fixtures/local-sign-in";
import { getLocalSupabase } from "#e2e/fixtures/local-supabase";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";

import { MySetsPage } from "./$tab.e2e.model";
import { savedSetsOptions } from "./-queries";

const test = createTest({
  mySetsPage: MySetsPage,
  explorePage: ExplorePage,
  signInPage: SignInPage,
  statisticsPage: StatisticsPage,
  navigationBar: NavigationBar,
  appBar: AppBar,
  snackbar: Snackbar,
});
const authenticatedTest = test.extend(authenticationFixtures).extend(supabaseFixtures);
const queryTest = test.extend(supabaseFixtures).extend(testUserFixtures);

authenticatedTest(
  "the account menu reflects profile changes after sign-in",
  async ({ page, appBar, testUser, supabaseAdmin }) => {
    async function updateUserMetadata(data: Record<string, string>) {
      const { error } = await supabaseAdmin.auth.admin.updateUserById(testUser.id, {
        user_metadata: data,
      });
      if (error) throw error;
      await signInWithLocalEmail(page, testUser.email);
    }

    await page.goto("/");
    await expect(appBar.accountButton.getByText("E", { exact: true })).toBeVisible();
    const accountGroup = page.getByRole("group", { name: testUser.email });
    await expect(async () => {
      if (await accountGroup.isVisible()) {
        await appBar.accountButton.press("Enter");
        await expect(accountGroup).toBeHidden({ timeout: 1000 });
      }
      await appBar.accountButton.focus();
      await appBar.accountButton.press("Enter");
      await expect(accountGroup).toBeVisible({ timeout: 1000 });
      await expect(appBar.signOut).toBeFocused({ timeout: 1000 });
    }).toPass();
    await appBar.signOut.press("Escape");
    await expect(appBar.accountButton).toBeFocused();

    await updateUserMetadata({ full_name: "Test User" });

    await expect(appBar.accountButton.getByText("T", { exact: true })).toBeVisible();
    await appBar.accountButton.click();
    const updatedAccountGroup = page.getByRole("group", { name: `Test User ${testUser.email}` });
    await expect(updatedAccountGroup.getByText("Test User", { exact: true })).toBeVisible();
    await expect(updatedAccountGroup.getByText(testUser.email, { exact: true })).toBeVisible();
    await appBar.accountButton.click();
    await updateUserMetadata({ avatar_url: "/logo192.png" });

    await expect(appBar.accountButton.getByAltText("")).toBeVisible();
    await updateUserMetadata({ avatar_url: "/missing-avatar.png" });
    await expect(appBar.accountButton.getByText("T", { exact: true })).toBeVisible();
    await updateUserMetadata({ avatar_url: "/logo192.png" });
    await expect(appBar.accountButton.getByAltText("")).toBeVisible();
    await page.reload();
    await expect(appBar.accountButton.getByAltText("")).toBeVisible();
    await appBar.accountButton.click();
    await expect(page.getByRole("group", { name: `Test User ${testUser.email}` })).toBeVisible();
  },
);

authenticatedTest(
  "switching accounts loads the new account metadata",
  async ({ page, appBar, baseURL, testUser, supabaseAdmin: admin }) => {
    const credentials = {
      email: `e2e-${crypto.randomUUID()}@example.com`,
      password: crypto.randomUUID(),
    };
    const { data, error } = await admin.auth.admin.createUser({
      ...credentials,
      email_confirm: true,
      user_metadata: { full_name: "Second User" },
    });
    if (error) throw error;
    const secondUser = data.user;

    async function deleteSecondUser() {
      const { error: deleteError } = await admin.auth.admin.deleteUser(secondUser.id);
      if (deleteError) throw deleteError;
    }

    try {
      await page.goto("/");
      const browser = page.context().browser();
      if (!browser || !baseURL) throw new Error("A browser and base URL are required.");
      const firstContext = await browser.newContext({ baseURL });
      try {
        await firstContext.addCookies(await page.context().cookies());
        const firstPage = await firstContext.newPage();
        await firstPage.goto("/");

        await signInWithLocalEmail(page, credentials.email);

        await expect(appBar.accountButton.getByText("S", { exact: true })).toBeVisible();
        await appBar.accountButton.click();
        await expect(
          page.getByRole("group", { name: `Second User ${credentials.email}` }),
        ).toBeVisible();
        await Promise.all([firstPage.reload(), page.reload()]);
        const firstAppBar = new AppBar(firstPage);
        await expect(firstAppBar.accountButton.getByText("E", { exact: true })).toBeVisible();
        await firstAppBar.accountButton.click();
        await expect(firstPage.getByRole("group", { name: testUser.email })).toBeVisible();
        await expect(appBar.accountButton.getByText("S", { exact: true })).toBeVisible();
      } finally {
        await firstContext.close();
      }
    } finally {
      await deleteSecondUser();
    }
  },
);

authenticatedTest(
  "navigation keeps each page's app bar, tabs and content in sync",
  async ({ explorePage, statisticsPage, mySetsPage, navigationBar, appBar, page }) => {
    await page.route("**/rest/v1/rpc/keyset_results*", (route) => route.fulfill({ json: [] }));
    await page.goto("/search");
    await navigationBar.getLink("Explore").click();
    await page.waitForLoadState("networkidle");
    await expect(appBar.title).toHaveText("KeycapLendar");
    const calendar = explorePage.getTab("calendar");
    await expect(calendar.tabLink).toHaveAttribute("aria-current", "page");
    await expect(
      explorePage.main.getByRole("heading", { name: "No current or upcoming sets" }),
    ).toBeVisible();
    await explorePage.getTab("live").select();
    await expect(explorePage.main.getByRole("heading", { name: "No live sets" })).toBeVisible();
    await page.goBack();
    await expect(calendar.tabLink).toHaveAttribute("aria-current", "page");
    await expect(
      explorePage.main.getByRole("heading", { name: "No current or upcoming sets" }),
    ).toBeVisible();

    await navigationBar.getLink("Statistics").click();
    await expect(page).toHaveURL(statisticsPage.url);
    await expect(appBar.title).toHaveText("Statistics");
    await expect(statisticsPage.tabs).toBeVisible();
    await expect(explorePage.tabs).toBeHidden();
    await expect(statisticsPage.tabs.getByRole("link", { name: "Summary" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      statisticsPage.main.getByRole("heading", { name: "Statistics summary is coming soon" }),
    ).toBeVisible({ timeout: 15_000 });

    await page.unroute("**/rest/v1/rpc/keyset_results*");
    await navigationBar.getLink("My Sets").click();
    await expect(page).toHaveURL(mySetsPage.url);
    await expect(appBar.title).toHaveText("My Sets");
    await expect(mySetsPage.tabs).toBeVisible();
    await expect(statisticsPage.tabs).toBeHidden();
    await expect(mySetsPage.tabs.getByRole("link", { name: "Favourites" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      mySetsPage.main.getByRole("heading", { name: "No favourite sets yet" }),
    ).toBeVisible();
    await mySetsPage.tabs.getByRole("link", { name: "Bought" }).click();
    await expect(
      mySetsPage.main.getByRole("heading", { name: "No bought sets yet" }),
    ).toBeVisible();
    await mySetsPage.tabs.getByRole("link", { name: "Hidden" }).click();
    await expect(
      mySetsPage.main.getByRole("heading", { name: "No hidden sets yet" }),
    ).toBeVisible();
  },
);

authenticatedTest(
  "saved sets are isolated by tab, sorted and updated after changing a membership",
  async ({ page, mySetsPage, supabaseAdmin: admin, testUser, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Saved ${suffix}`;
    const ids = [`saved-a-${suffix}`, `saved-b-${suffix}`, `saved-c-${suffix}`] as const;
    testStack.defer(async () => {
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await admin
        .from("keysets")
        .delete()
        .in("id", [...ids])
        .throwOnError();
    });
    await admin.from("profiles").insert({ name: profile }).throwOnError();
    await seedKeysets([
      {
        id: ids[0],
        profile,
        colorway: "Alpha",
        ic_date: "2020-01-01",
        gb_launch: "2021-01-01",
        thumbnail: "",
        details: "",
        designers: katLich.designers,
      },
      {
        id: ids[1],
        profile,
        colorway: "Beta",
        ic_date: "2022-01-01",
        gb_launch: null,
        thumbnail: "",
        details: "",
        designers: katLich.designers,
      },
      {
        id: ids[2],
        profile,
        colorway: "Gamma",
        ic_date: "2023-01-01",
        gb_launch: "2023-01-01",
        thumbnail: "",
        details: "",
        designers: katLich.designers,
      },
    ]);
    await admin
      .from("user_keysets")
      .insert([
        { user_id: testUser.id, keyset_id: ids[0], category: "favorites" },
        { user_id: testUser.id, keyset_id: ids[1], category: "favorites" },
        { user_id: testUser.id, keyset_id: ids[2], category: "bought" },
        { user_id: testUser.id, keyset_id: ids[1], category: "hidden" },
      ])
      .throwOnError();
    const { data: otherAccount, error: accountError } = await admin.auth.admin.createUser({
      email: `e2e-${crypto.randomUUID()}@example.com`,
      password: crypto.randomUUID(),
      email_confirm: true,
    });
    if (accountError) throw accountError;
    testStack.defer(async () => {
      const { error } = await admin.auth.admin.deleteUser(otherAccount.user.id);
      if (error) throw error;
    });
    await admin
      .from("user_keysets")
      .insert({ user_id: otherAccount.user.id, keyset_id: ids[2], category: "favorites" })
      .throwOnError();

    await mySetsPage.goto();
    const cards = page.getByRole("article");
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toHaveAccessibleName(`${profile} Alpha`);
    await expect(cards.nth(1)).toHaveAccessibleName(`${profile} Beta`);
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    const grouping = page.getByRole("combobox", { name: "Group by" });
    await expect(grouping).toHaveValue("Profile");
    await expect(page.getByRole("heading", { name: `${profile} (2)`, exact: true })).toBeVisible();
    await grouping.click();
    await page.getByRole("option", { name: "None", exact: true }).click();
    await expect(grouping).toHaveValue("None");
    await expect(page.getByRole("heading", { name: `${profile} (2)`, exact: true })).toHaveCount(0);
    await page.reload();
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await expect(grouping).toHaveValue("None");
    await grouping.click();
    await page.getByRole("option", { name: "Group-buy month" }).click();
    await expect(page).toHaveURL(/groupBy=gb_launch/);
    await expect(page.getByRole("heading", { name: "January 2021" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "No date" })).toBeVisible();
    await expect(cards.nth(0)).toHaveAccessibleName(`${profile} Alpha`);
    await expect(cards.nth(1)).toHaveAccessibleName(`${profile} Beta`);
    await page.reload();
    await expect(page.getByRole("heading", { name: "January 2021" })).toBeVisible();
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await expect(grouping).toHaveValue("Group-buy month");
    await grouping.click();
    await page.getByRole("option", { name: "Profile", exact: true }).click();
    await expect(grouping).toHaveValue("Profile");
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await expect(page.getByRole("option", { name: "Best match" })).toHaveCount(0);
    await page.getByRole("option", { name: "Group-buy launch" }).click();
    await expect(page).toHaveURL(/sortBy=gb_launch/);
    await expect(page.getByRole("heading", { name: "January 2021" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "No date" })).toBeVisible();
    await expect(cards.nth(0)).toHaveAccessibleName(`${profile} Alpha`);
    await expect(cards.nth(1)).toHaveAccessibleName(`${profile} Beta`);
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "IC date" }).click();
    await expect(grouping).toHaveValue("IC month");
    await expect(cards.nth(0)).toHaveAccessibleName(`${profile} Beta`);
    await page.reload();
    await expect(cards.nth(0)).toHaveAccessibleName(`${profile} Beta`);
    await mySetsPage.tabs.getByRole("link", { name: "Bought" }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0)).toHaveAccessibleName(`${profile} Gamma`);
    await expect(page).toHaveURL(/sortBy=ic_date/);
    await mySetsPage.tabs.getByRole("link", { name: "Hidden" }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0)).toHaveAccessibleName(`${profile} Beta`);
    await page.getByRole("link", { name: `${profile} Beta` }).click();
    const hidden = page.getByRole("button", { name: "Hidden", exact: true });
    await expect(hidden).toBePressed();
    await hidden.click();
    await expect(hidden).toHaveAttribute("aria-disabled", "false");
    await expect(hidden).not.toBePressed();
    await page.goBack();
    await expect(page.getByRole("heading", { name: "No hidden sets yet" })).toBeVisible();
    await mySetsPage.tabs.getByRole("link", { name: "Favourites" }).click();
    await expect(cards).toHaveCount(2);
    await page.getByRole("link", { name: "Search", exact: true }).click();
    await page.getByRole("searchbox", { name: "Search keysets" }).fill(`${profile} Beta`);
    const favourite = page.getByRole("button", { name: `Favourite ${profile} Beta` });
    await expect(favourite).toBePressed();
    await favourite.click();
    await expect(favourite).toHaveAttribute("aria-disabled", "false");
    await expect(favourite).not.toBePressed();
    await page.goBack();
    await expect(cards).toHaveCount(1);
    await expect(cards.nth(0)).toHaveAccessibleName(`${profile} Alpha`);
  },
);

for (const view of ["card", "list"] as const) {
  authenticatedTest(
    `sorting, tab changes and opening a saved set animate ${view} results appropriately`,
    async ({ page, mySetsPage, supabaseAdmin: admin, testUser }) => {
      const transitions: Array<{
        scope: string;
        animations: Array<string>;
        motions?: Array<string>;
      }> = [];
      page.on("console", (message) => {
        if (!message.text().startsWith("keyset-transition:")) return;
        transitions.push(JSON.parse(message.text().slice("keyset-transition:".length)));
      });
      await page.addInitScript(() => {
        const elementTransition = Element.prototype.startViewTransition;
        // The proxy retains the original receiver.
        // oxlint-disable-next-line typescript/unbound-method
        const documentTransition = document.startViewTransition;
        if (!elementTransition || !documentTransition) {
          throw new Error("View transitions are not supported.");
        }
        Element.prototype.startViewTransition = new Proxy(elementTransition, {
          apply(target, receiver: Element, args) {
            const transition: ViewTransition = Reflect.apply(target, receiver, args);
            if (transition.types.has("keyset-results") || transition.types.has("tabs-navigation")) {
              void transition.ready.then(
                () => {
                  const activeAnimations = receiver.getAnimations({ subtree: true });
                  const animations = activeAnimations
                    .map((animation) => {
                      const effect = animation.effect;
                      return effect instanceof KeyframeEffect ? effect.pseudoElement : null;
                    })
                    .filter((name): name is string => name !== null);
                  const motions = activeAnimations.flatMap((animation) => {
                    const effect = animation.effect;
                    if (
                      !(animation instanceof CSSAnimation) ||
                      !(effect instanceof KeyframeEffect)
                    ) {
                      return [];
                    }
                    return [`${effect.pseudoElement}:${animation.animationName}`];
                  });
                  const scope = transition.types.has("keyset-results") ? "grid" : "tabs";
                  console.debug(
                    `keyset-transition:${JSON.stringify({ scope, animations, motions })}`,
                  );
                },
                () => {},
              );
            }
            return transition;
          },
        });
        document.startViewTransition = new Proxy(documentTransition, {
          apply(target, receiver: Document, args) {
            const transition: ViewTransition = Reflect.apply(target, receiver, args);
            void transition.ready.then(
              () => {
                const animations = receiver
                  .getAnimations()
                  .map((animation) => {
                    const effect = animation.effect;
                    return effect instanceof KeyframeEffect ? effect.pseudoElement : null;
                  })
                  .filter((name): name is string => name !== null);
                console.debug(
                  `keyset-transition:${JSON.stringify({ scope: "document", animations })}`,
                );
              },
              () => {},
            );
            return transition;
          },
        });
      });
      const { data: otherKeyset, error: otherKeysetError } = await admin
        .from("keysets")
        .select("id")
        .eq("id", "0DUMr7B0I7PmPddsM3w8")
        .single();
      if (otherKeysetError) throw otherKeysetError;
      await admin
        .from("user_keysets")
        .insert([
          { user_id: testUser.id, keyset_id: katLich.id, category: "favorites" },
          { user_id: testUser.id, keyset_id: wsMizu.id, category: "favorites" },
          { user_id: testUser.id, keyset_id: katLich.id, category: "bought" },
          { user_id: testUser.id, keyset_id: otherKeyset.id, category: "bought" },
        ])
        .throwOnError();
      await admin.from("user_settings").upsert({ user_id: testUser.id, view }).throwOnError();
      await mySetsPage.goto();
      await expect(page.getByRole("link", { name: "KAT Lich", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Sort", exact: true }).click();
      await page.getByRole("button", { name: "Z-A" }).click();
      const results = view === "card" ? page.getByRole("article") : page.locator("li[data-keyset]");
      await expect(
        results.nth(0).getByRole("link", { name: "WS Mizu", exact: true }),
      ).toBeVisible();
      const lichName = keysetTransitionName(katLich.id);
      await expect
        .poll(() =>
          transitions.some(
            ({ scope, animations }) =>
              scope === "grid" && animations.includes(`::view-transition-group(${lichName})`),
          ),
        )
        .toBe(true);
      await page.keyboard.press("Escape");
      await page.getByRole("link", { name: "KAT Lich", exact: true }).click();
      await expect(page.getByRole("heading", { name: "KAT Lich", level: 1 })).toBeVisible();
      const textGroup = `::view-transition-group(${lichName}-name)`;
      const oldText = `::view-transition-old(${lichName}-name)`;
      const newText = `::view-transition-new(${lichName}-name)`;
      const mediaGroup = `::view-transition-group(${lichName}-media)`;
      await expect
        .poll(
          () =>
            transitions.filter(
              ({ scope, animations }) =>
                scope === "document" &&
                animations.includes(textGroup) &&
                animations.includes(mediaGroup) &&
                animations.includes(oldText) &&
                animations.includes(newText),
            ).length,
        )
        .toBe(1);
      await page.goBack();
      await expect(page.getByRole("link", { name: "KAT Lich", exact: true })).toBeVisible();
      await expect
        .poll(
          () =>
            transitions.filter(
              ({ scope, animations }) =>
                scope === "document" &&
                animations.includes(textGroup) &&
                animations.includes(mediaGroup) &&
                animations.includes(oldText) &&
                animations.includes(newText),
            ).length,
        )
        .toBe(2);
      await using previousLich = await page
        .getByRole("link", { name: "KAT Lich", exact: true })
        .elementHandle();
      if (!previousLich) throw new Error("The shared keyset was not found.");
      // Preload the tab so the slide is between populated panels, not into its loading indicator.
      const boughtPreloaded = page.waitForResponse(
        (response) =>
          response.url().includes("/rest/v1/rpc/keyset_results") &&
          response.request().postDataJSON()?.p_category === "bought",
      );
      await mySetsPage.tabs.getByRole("link", { name: "Bought" }).hover();
      await boughtPreloaded;
      await mySetsPage.tabs.getByRole("link", { name: "Bought" }).click();
      await expect(page).toHaveURL(/\/my-sets\/bought/);
      await expect(results).toHaveCount(2);
      await expect.poll(() => previousLich.evaluate((element) => element.isConnected)).toBe(false);
      await expect
        .poll(() => transitions.find(({ scope }) => scope === "tabs"))
        .toMatchObject({
          motions: expect.arrayContaining([
            "::view-transition-old(match-element):tabs-panel-slide-out",
            "::view-transition-new(match-element):tabs-panel-slide-in",
          ]),
        });
      expect(transitions.find(({ scope }) => scope === "tabs")?.animations).not.toContain(
        `::view-transition-group(${lichName})`,
      );
      await mySetsPage.tabs.getByRole("link", { name: "Favourites" }).click();
      await expect(
        results.nth(0).getByRole("link", { name: "WS Mizu", exact: true }),
      ).toBeVisible();
      await expect
        .poll(() => transitions.filter(({ scope }) => scope === "tabs")[1])
        .toMatchObject({
          motions: expect.arrayContaining([
            "::view-transition-old(match-element):tabs-panel-slide-out",
            "::view-transition-new(match-element):tabs-panel-slide-in",
          ]),
        });
      await page.emulateMedia({ reducedMotion: "reduce" });
      const gridTransitionCount = transitions.filter(({ scope }) => scope === "grid").length;
      await page.getByRole("button", { name: "Sort", exact: true }).click();
      const ascending = page.getByRole("button", { name: "A-Z" });
      await ascending.click();
      await expect(
        results.nth(0).getByRole("link", { name: "KAT Lich", exact: true }),
      ).toBeVisible();
      await expect(ascending).toBeFocused();
      expect(transitions.filter(({ scope }) => scope === "grid")).toHaveLength(gridTransitionCount);
      if (view === "list") {
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Favourite KAT Lich" }).click();
        await expect(page.getByRole("link", { name: "KAT Lich", exact: true })).toHaveCount(0);
        await mySetsPage.tabs.getByRole("link", { name: "Bought" }).click();
        const favourite = page.getByRole("button", { name: "Favourite KAT Lich" });
        await expect(favourite).not.toBePressed();
        await favourite.click();
        await expect(favourite).toBePressed();
        await expect(favourite).toHaveAttribute("aria-disabled", "false");
        await page.reload();
        await expect(page.getByRole("button", { name: "Favourite KAT Lich" })).toBePressed();
      }
    },
  );
}

authenticatedTest(
  "switching to a tab that is still loading shows its loading indicator instead of the previous tab",
  async ({ page, mySetsPage, supabaseAdmin: admin, testUser, testStack }) => {
    await admin
      .from("user_keysets")
      .insert([
        { user_id: testUser.id, keyset_id: katLich.id, category: "favorites" },
        { user_id: testUser.id, keyset_id: wsMizu.id, category: "bought" },
      ])
      .throwOnError();
    const requestStarted = Promise.withResolvers<void>();
    const response = Promise.withResolvers<void>();
    testStack.defer(() => response.resolve());
    await page.route("**/rest/v1/rpc/keyset_results*", async (route) => {
      if (route.request().postDataJSON()?.p_category === "bought") {
        requestStarted.resolve();
        await response.promise;
      }
      await route.continue();
    });
    await mySetsPage.goto();
    await expect(page.getByRole("link", { name: "KAT Lich", exact: true })).toBeVisible();
    // Hovering starts an intent preload, which the navigation adopts.
    const bought = mySetsPage.tabs.getByRole("link", { name: "Bought" });
    await bought.hover();
    await requestStarted.promise;
    await bought.click();
    await expect(page).toHaveURL(/\/my-sets\/bought/);
    await expect(page.getByRole("progressbar", { name: "Loading saved sets…" })).toBeVisible();
    await expect(page.getByRole("link", { name: "KAT Lich", exact: true })).toHaveCount(0);
    response.resolve();
    await expect(page.getByRole("link", { name: "WS Mizu", exact: true })).toBeVisible();
  },
);

queryTest(
  "designer sorting uses the first collaborator before limiting search results",
  async ({ supabase, supabaseAdmin: admin, testUser, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Designer sorting ${suffix}`;
    const alpha = `Alpha ${suffix}`;
    const middle = `Middle ${suffix}`;
    const zulu = `Zulu ${suffix}`;
    const designers = [alpha, middle, zulu];
    const collaborationId = `collaboration-${suffix}`;
    const middleId = `middle-${suffix}`;
    const lastId = `last-${suffix}`;
    const ids = [collaborationId, middleId, lastId];
    testStack.defer(async () => {
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
      await admin.from("designers").delete().in("username", designers).throwOnError();
    });
    testStack.defer(async () => {
      await admin.from("keysets").delete().in("id", ids).throwOnError();
    });
    await admin.from("profiles").insert({ name: profile }).throwOnError();
    await admin
      .from("designers")
      .insert(designers.map((username) => ({ username })))
      .throwOnError();
    await seedKeysets([
      {
        id: collaborationId,
        profile,
        colorway: "Collaboration",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        designers: [zulu, alpha],
      },
      {
        id: middleId,
        profile,
        colorway: "Middle",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        designers: [middle],
      },
      {
        id: lastId,
        profile,
        colorway: "Last",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        designers: [zulu],
      },
    ]);
    await admin
      .from("user_keysets")
      .insert(ids.map((keyset_id) => ({ user_id: testUser.id, keyset_id, category: "favorites" })))
      .throwOnError();
    const { error } = await supabase.auth.signInWithPassword(testUser);
    if (error) throw error;

    const client = new QueryClient();
    const ascending = { sortBy: "designer", sortDir: "asc" } as const;
    const descending = { sortBy: "designer", sortDir: "desc" } as const;
    const searchAsc = await client.infiniteQuery(
      keysetSearchOptions({
        supabase,
        accountId: null,
        searchTerm: profile,
        sort: ascending,
        groupBy: "none",
        pageSize: 2,
      }),
    );
    const searchDesc = await client.infiniteQuery(
      keysetSearchOptions({
        supabase,
        accountId: null,
        searchTerm: profile,
        sort: descending,
        groupBy: "none",
        pageSize: 2,
      }),
    );
    const savedAsc = await client.infiniteQuery(
      savedSetsOptions({
        supabase,
        accountId: testUser.id,
        category: "favorites",
        sort: ascending,
        groupBy: "none",
      }),
    );
    const savedDesc = await client.infiniteQuery(
      savedSetsOptions({
        supabase,
        accountId: testUser.id,
        category: "favorites",
        sort: descending,
        groupBy: "none",
      }),
    );
    expect(searchAsc.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id))).toEqual(
      ids.slice(0, 2),
    );
    expect(searchDesc.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id))).toEqual(
      [lastId, middleId],
    );
    expect(savedAsc.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id))).toEqual(
      ids,
    );
    expect(savedDesc.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id))).toEqual(
      ids.toReversed(),
    );
  },
);

queryTest(
  "saved-set queries retrieve results beyond the API page limit",
  async ({ supabase, supabaseAdmin: admin, testUser, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Pagination ${suffix}`;
    const ids = Array.from({ length: 1001 }, (_, index) => `pagination-${suffix}-${index}`);
    testStack.defer(async () => {
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await admin.from("keysets").delete().eq("profile", profile).throwOnError();
    });
    await admin.from("profiles").insert({ name: profile }).throwOnError();
    await seedKeysets(
      ids.map((id) => ({
        id,
        profile,
        colorway: id,
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: katLich.designers,
      })),
    );
    await admin
      .from("user_keysets")
      .insert(ids.map((keyset_id) => ({ user_id: testUser.id, keyset_id, category: "favorites" })))
      .throwOnError();
    const { error } = await supabase.auth.signInWithPassword(testUser);
    if (error) throw error;
    const client = new QueryClient();
    const options = savedSetsOptions({
      supabase,
      accountId: testUser.id,
      category: "favorites",
      sort: { sortBy: "name", sortDir: "asc" },
      groupBy: "profile",
    });
    const first = await client.infiniteQuery(options);
    expect(first.pages).toHaveLength(1);
    expect(first.pages[0]?.entries).toHaveLength(48);
    expect(first.pages[0]?.entries.every(({ groupCount }) => groupCount === 1001)).toBe(true);
    expect(first.pages[0]?.next).toBe(48);
    const results = await client.infiniteQuery({ ...options, pages: 21 });
    const keysets = results.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset.id));
    expect(keysets).toHaveLength(1001);
    expect(new Set(keysets)).toEqual(new Set(ids));
    expect(results.pages.at(-1)?.next).toBeUndefined();
    expect(
      results.pages.every((page) => page.entries.every(({ groupCount }) => groupCount === 1001)),
    ).toBe(true);
    const favourites = await client.query(favouriteKeysetsOptions(supabase, testUser.id, ids));
    expect(new Set(favourites)).toEqual(new Set(ids));
  },
);

test("signed-out visitors cannot open My Sets directly", async ({
  mySetsPage,
  signInPage,
  page,
}) => {
  await mySetsPage.goto({ expectTitle: false });
  await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
  await expect(page).toHaveTitle(signInPage.title);
  await expect(signInPage.githubButton).toBeVisible();
});

authenticatedTest(
  "a session survives reload and sign-out removes access",
  async ({ mySetsPage, signInPage, navigationBar, appBar, page }) => {
    await mySetsPage.goto();
    await expect(appBar.title).toHaveText("My Sets");
    await expect(navigationBar.getLink("My Sets")).toBeVisible();
    await page.reload();
    await page.waitForLoadState("networkidle");
    await expect(appBar.title).toHaveText("My Sets");
    await appBar.accountButton.click();
    await appBar.signOut.click();
    await expect(page).toHaveURL("/");
    await expect(navigationBar.getLink("My Sets")).toBeHidden();
    await expect(appBar.accountLink).toBeVisible();
    await navigationBar.getLink("Statistics").click();
    await expect(page).toHaveURL("/statistics/summary");
    await expect(appBar.accountLink).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL("/");
    await page.goBack();
    await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
    const guardPage = await page.context().newPage();
    await guardPage.goto(mySetsPage.url);
    await expect(guardPage).toHaveURL((url) => signInPage.matchesUrl(url));
  },
);

authenticatedTest(
  "failed remote sign-out shows a dismissible snackbar after signing out locally",
  async ({ mySetsPage, navigationBar, appBar, snackbar, page }) => {
    const supabase = getLocalSupabase();
    const logoutUrl = `${supabase.url}/auth/v1/logout?scope=local`;
    await page.route(logoutUrl, (route) =>
      route.fulfill({
        status: 400,
        json: { code: "unexpected_failure", message: "The sign-out request failed." },
      }),
    );

    await mySetsPage.goto();
    await page.waitForLoadState("networkidle");
    await appBar.accountButton.click();
    await appBar.signOut.click();

    await expect(snackbar.getMessage("Could not sign out. Please try again.")).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(appBar.accountLink).toBeVisible();
    await expect(navigationBar.getLink("My Sets")).toBeHidden();
    await snackbar.dismissButton.focus();
    await snackbar.dismissButton.press("Enter");
    await expect(snackbar.surface).toBeHidden();
  },
);

authenticatedTest(
  "signing out in another tab leaves My Sets",
  async ({ mySetsPage, appBar, page }) => {
    await mySetsPage.goto();
    await expect(appBar.title).toHaveText("My Sets");

    const otherPage = await page.context().newPage();
    await otherPage.goto(mySetsPage.url);
    await page.waitForLoadState("networkidle");
    await otherPage.waitForLoadState("networkidle");
    const otherAppBar = new AppBar(otherPage);
    await expect(otherAppBar.title).toHaveText("My Sets");

    await appBar.accountButton.click();
    await appBar.signOut.click();
    await expect(otherPage).toHaveURL("/");
    await expect(otherAppBar.accountLink).toBeVisible();
  },
);

authenticatedTest(
  "sign out remains available after another tab signs back in",
  async ({ testUser, appBar, page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const otherPage = await page.context().newPage();
    await otherPage.goto("/");
    await otherPage.waitForLoadState("networkidle");
    const otherAppBar = new AppBar(otherPage);

    await appBar.accountButton.click();
    await appBar.signOut.click();
    await expect(appBar.accountLink).toBeVisible();
    await expect(otherAppBar.accountLink).toBeVisible();

    await signInWithLocalEmail(otherPage, testUser.email);

    await expect(appBar.accountButton).toBeVisible();
    await appBar.accountButton.click();
    await expect(appBar.signOut).toBeEnabled();
    await appBar.signOut.click();
    await expect(appBar.accountLink).toBeVisible();
  },
);

authenticatedTest(
  "a revoked refresh token is treated as signed out on a protected route",
  async ({ page, mySetsPage, signInPage, supabaseAdmin: admin }) => {
    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find((cookie) => cookie.name.endsWith("-auth-token"));
    if (!sessionCookie?.value.startsWith("base64-")) {
      throw new Error("The test session cookie was not found.");
    }
    const session = v.parse(
      v.looseObject({
        access_token: v.string(),
        refresh_token: v.string(),
        expires_at: v.number(),
      }),
      JSON.parse(Buffer.from(sessionCookie.value.slice(7), "base64url").toString()),
    );
    const { error } = await admin.auth.admin.signOut(session.access_token);
    if (error) throw error;
    session.expires_at = 1;
    await page.context().addCookies([
      {
        ...sessionCookie,
        value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
      },
    ]);

    await mySetsPage.goto({ expectTitle: false });
    await expect(page).toHaveURL((url) => signInPage.matchesUrl(url));
    await expect(signInPage.githubButton).toBeVisible();
  },
);

authenticatedTest(
  "deleting an account after confirmation signs out and removes the user",
  async ({ mySetsPage, navigationBar, appBar, snackbar, testUser, page, supabase: client }) => {
    await mySetsPage.goto();
    await page.waitForLoadState("networkidle");
    await appBar.accountButton.click();
    await appBar.deleteAccount.click();
    const cancelButton = appBar.deleteAccountDialog.getByRole("button", { name: "Cancel" });
    await expect(cancelButton).toBeFocused();
    await cancelButton.press("Enter");
    await expect(appBar.deleteAccountDialog).toBeHidden();
    await expect(appBar.accountButton).toBeFocused();

    await appBar.accountButton.click();
    await appBar.deleteAccount.click();
    await appBar.deleteAccountDialog.getByRole("button", { name: "Delete account" }).click();

    await expect(snackbar.getMessage("Your account has been deleted.")).toBeVisible();
    await expect(page).toHaveURL("/");
    await expect(appBar.accountLink).toBeVisible();
    await expect(navigationBar.getLink("My Sets")).toBeHidden();

    const { error } = await client.auth.signInWithPassword(testUser);
    expect(error?.code).toBe("invalid_credentials");
  },
);
