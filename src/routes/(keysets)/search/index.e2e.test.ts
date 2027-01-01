import * as crypto from "node:crypto";

import { http, HttpResponse, passthrough } from "msw";

import * as cardCopy from "#/routes/(keysets)/-components/keyset-card/copy";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import { KeysetDetailPages } from "#/routes/(keysets)/keysets/$id.{-$displayName}.e2e.model";
import * as actionsCopy from "#/routes/(keysets)/keysets/-components/detail-actions/copy";
import { StatisticsPage } from "#/routes/statistics/route.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { PreferencesDialog } from "#/shared/components/prefs/dialog.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import type { KeysetDetailData } from "#/shared/lib/keysets";
import { code } from "#/utils";
import {
  authenticationFixtures,
  createTest,
  expect,
  seedKeysets,
  seedOwnKeyset as seedOwnKeysetFixture,
  supabaseFixtures,
  testDesigners,
} from "#e2e/fixtures";
import { mockServerFn } from "#e2e/fixtures/msw";
import { serverFns } from "#e2e/fixtures/server-fns.gen";
import { createDisposablePromise } from "#test/common/disposable-promise";

import { SearchPage } from "./index.e2e.model";

const test = createTest({
  searchPage: SearchPage,
  keysetDetailPages: KeysetDetailPages,
  statisticsPage: StatisticsPage,
  navigationBar: NavigationBar,
  appBar: AppBar,
  preferences: PreferencesDialog,
});
const catalogueTest = test.extend(supabaseFixtures);
const authenticatedTest = test.extend(authenticationFixtures).extend(supabaseFixtures);
const ownSeedColour = "#2e516b";

/** Seeds a keyset of the test's own, with a known seed colour. */
function seedOwnKeyset(options: Parameters<typeof seedOwnKeysetFixture>[0]) {
  return seedOwnKeysetFixture({ seedColour: ownSeedColour, ...options });
}

/** A search result that mocked searches return; it is not in the database. */
const mockedResult = {
  id: "mocked-result",
  short_id: "mockedresult",
  profile: "Mocked",
  profile_info: { cherry: false },
  sculpt: null,
  colorway: "Result",
  designers: [...testDesigners],
  ic_date: "2024-07-10",
  gb_launch: null,
  gb_launch_precision: "day",
  gb_end: null,
  status: "ic",
  status_override: null,
  thumbnail: "",
  square_thumbnail: "",
  details: "https://example.test/mocked-result",
  sales_graph: null,
  sales_graph_third_party: null,
  notes: null,
  shipped: false,
  manufacturer: null,
  material: null,
  non_default_material: null,
  revision: null,
  seed_color: null,
  keyset_colors: [],
  listings: [],
  kit_prices: [],
  supplemental_images: [],
  eta: null,
  eta_precision: null,
  original_eta: null,
  original_eta_precision: null,
  ship_date: null,
  ship_date_precision: null,
  created_at: "2024-07-10T00:00:00.000Z",
  updated_at: "2024-07-10T00:00:00.000Z",
  group_count: 1,
} satisfies KeysetDetailData & { group_count: number };
const mockedResultName = `${mockedResult.profile} ${mockedResult.colorway}`;

catalogueTest(
  "entering search focuses its input without stealing focus on sort changes",
  async ({ page, statisticsPage, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto("/");
    await page.getByRole("link", { name: "Search", exact: true }).click();
    const search = page.getByRole("searchbox", { name: "Search keysets" });
    await expect(search).toBeFocused();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(search).toBeFocused();
    await search.fill(keyset.colorway);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    const sort = page.getByRole("button", { name: "Sort", exact: true });
    await sort.click();
    const sortBy = page.getByRole("combobox", { name: "Sort by" });
    await sortBy.click();
    await page.getByRole("option", { name: "Name", exact: true }).click();
    await expect(page).toHaveURL(/sortBy=name/);
    await expect(search).not.toBeFocused();
    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeFocused();
    await page.goBack();
    await expect(page.getByRole("main")).toBeFocused();
    await page.getByRole("link", { name: "Statistics", exact: true }).click();
    // Leaving before Statistics commits keeps the pathname, so Search is not re-entered.
    await expect(page).toHaveTitle(statisticsPage.title);
    await page.getByRole("link", { name: "Search", exact: true }).click();
    await expect(search).toBeFocused();
  },
);

catalogueTest(
  "signed-out search results offer to share or open each set",
  async ({ page, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: new RegExp(`^(Share|Copy link to) ${RegExp.escape(keyset.name)}$`),
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: `Open page for ${keyset.name}` })).toHaveAttribute(
      "href",
      keyset.details,
    );
    await expect(page.getByRole("button", { name: `Favourite ${keyset.name}` })).toHaveCount(0);
  },
);

catalogueTest(
  "keyset specifications show the profile or Cherry",
  async ({ page, supabaseAdmin, testStack }) => {
    const profiled = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    const cherry = await seedOwnKeyset({ admin: supabaseAdmin, testStack, cherry: true });
    await page.goto(`/keysets/${profiled.id}`);
    await expect(page.getByRole("definition").filter({ hasText: profiled.profile })).toBeVisible();

    await page.goto(`/keysets/${cherry.id}`);
    await expect(page.getByRole("heading", { name: cherry.name, level: 1 })).toBeVisible();
    await expect(page.getByRole("definition").filter({ hasText: "Cherry" })).toBeVisible();
  },
);

catalogueTest(
  "the detail seed action saves colours without leaving the keyset",
  async ({ page, context, preferences, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/keysets/${keyset.id}/${encodeURIComponent(keyset.name)}`);
    const url = page.url();
    const colour = page.getByRole("button", { name: "Seed colour", exact: true });
    await colour.focus();
    await colour.press("Enter");
    await expect(context).toHaveCookie(
      "keycaplendar-seed_color",
      encodeURIComponent(ownSeedColour),
    );
    await expect(colour).toBeFocused();
    await expect(page).toHaveURL(url);
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    await page.reload();
    await preferences.open();
    await preferences.seedTab.click();
    await expect(preferences.hexColour).toHaveValue(ownSeedColour.slice(1).toUpperCase());
  },
);

for (const fallback of ["reduced motion", "no View Transitions support"] as const) {
  catalogueTest(
    `detail colours still apply with ${fallback}`,
    async ({ page, context, supabaseAdmin, testStack }) => {
      const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
      if (fallback === "reduced motion") {
        await page.emulateMedia({ reducedMotion: "reduce" });
      } else {
        await page.addInitScript(() => {
          Object.defineProperty(Document.prototype, "startViewTransition", {
            configurable: true,
            value: undefined,
          });
        });
      }
      await page.goto(`/keysets/${keyset.id}/${encodeURIComponent(keyset.name)}`);
      const colour = page.getByRole("button", { name: "Seed colour", exact: true });
      await colour.click();
      await expect(context).toHaveCookie(
        "keycaplendar-seed_color",
        encodeURIComponent(ownSeedColour),
      );
      await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    },
  );
}

catalogueTest(
  "search honours list view and returns to the grouped list",
  async ({ page, context, baseURL, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await context.addCookies([{ name: "keycaplendar-view", value: "list", url: baseURL }]);
    await page.goto(
      `/search?query=${encodeURIComponent(keyset.colorway)}&sortBy=name&groupBy=profile`,
    );
    const group = page.getByRole("list", { name: keyset.profile });
    const link = group.getByRole("link", { name: keyset.name, exact: true });
    await expect(link).toBeVisible();
    await expect(group.getByRole("link", { name: `Open page for ${keyset.name}` })).toBeVisible();
    await link.click();
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("list", { name: keyset.profile })).toBeVisible();
  },
);

catalogueTest(
  "detail Open page link opens the stored website without leaving the application",
  async ({ page, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.context().route(keyset.details, (route) =>
      route.fulfill({
        contentType: "text/html",
        body: code.html`
          <!doctype html>
          <title>Keyset website</title>
        `,
      }),
    );
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    const card = page.getByRole("article", { name: keyset.name });
    await expect(card.getByRole("link", { name: `Open page for ${keyset.name}` })).toHaveAttribute(
      "href",
      keyset.details,
    );
    await card.getByRole("link", { name: keyset.name, exact: true }).click();
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    const detailUrl = page.url();
    const detailPopup = page.waitForEvent("popup");
    await page.getByRole("link", { name: "Open page" }).click();
    const detailWebsite = await detailPopup;
    await expect(detailWebsite).toHaveURL(keyset.details);
    await expect(detailWebsite).toHaveTitle("Keyset website");
    const detailWebsiteContext = await detailWebsite.evaluate(() => ({
      hasOpener: window.opener !== null,
      referrer: document.referrer,
    }));
    expect(detailWebsiteContext).toEqual({ hasOpener: false, referrer: "" });
    await detailWebsite.close();
    await expect(page).toHaveURL(detailUrl);
  },
);

test("shows initial loading before the first search results", async ({
  page,
  network,
  testStack,
}) => {
  await page.goto("/search");
  const requestStarted = Promise.withResolvers<void>();
  const response = Promise.withResolvers<void>();
  testStack.defer(() => response.resolve());
  network.use(
    http.post("*/rest/v1/rpc/keyset_results", async () => {
      requestStarted.resolve();
      await response.promise;
      return HttpResponse.json([mockedResult]);
    }),
  );
  await page.clock.install();
  await page.getByRole("searchbox", { name: "Search keysets" }).fill(mockedResult.colorway);
  await page.clock.fastForward(300);
  await requestStarted.promise;
  await expect(page.getByRole("progressbar", { name: "Loading keysets…" })).toBeVisible();
  response.resolve();
  await expect(page.getByRole("heading", { name: mockedResultName })).toBeVisible();
  await page.clock.fastForward(500);
  await expect(page.getByRole("progressbar")).toHaveCount(0);
});

catalogueTest(
  "keeps search progress visible briefly after a fast search",
  async ({ page, network, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    const requestStarted = Promise.withResolvers<void>();
    const response = Promise.withResolvers<void>();
    testStack.defer(() => response.resolve());
    network.use(
      http.post("*/rest/v1/rpc/keyset_results", async () => {
        requestStarted.resolve();
        await response.promise;
        return HttpResponse.json([mockedResult]);
      }),
    );
    await page.clock.pauseAt(new Date());
    await page.getByRole("searchbox", { name: "Search keysets" }).fill(mockedResult.colorway);
    await page.clock.fastForward(300);
    await requestStarted.promise;
    await page.clock.runFor(1);
    const progress = page.getByRole("progressbar", { name: "Searching…" });
    await expect(progress).toHaveCount(1);
    response.resolve();
    await expect(page.getByRole("heading", { name: mockedResultName })).toBeVisible();
    await page.clock.fastForward(498);
    await expect(progress).toHaveCount(1);
    await page.clock.fastForward(2);
    await expect(progress).toHaveCount(0);
  },
);

catalogueTest(
  "keeps previous search results visible while the next search loads",
  async ({ page, network, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    const requestStarted = Promise.withResolvers<void>();
    const response = Promise.withResolvers<void>();
    testStack.defer(() => response.resolve());
    network.use(
      http.post("*/rest/v1/rpc/keyset_results", async () => {
        requestStarted.resolve();
        await response.promise;
        return HttpResponse.json([mockedResult]);
      }),
    );
    await page.clock.install();
    await page.getByRole("searchbox", { name: "Search keysets" }).fill(mockedResult.colorway);
    await page.clock.fastForward(300);
    await requestStarted.promise;
    await page.clock.fastForward(2000);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "Loading page" })).toHaveCount(0);
    await expect(page.getByRole("progressbar", { name: "Loading keysets…" })).toHaveCount(0);
    await expect(page.getByRole("progressbar", { name: "Searching…" })).toHaveCount(1);
    response.resolve();
    await expect(page.getByRole("heading", { name: mockedResultName })).toBeVisible();
    await expect(page.getByRole("heading", { name: keyset.name })).toHaveCount(0);
    await expect(page.getByRole("progressbar", { name: "Searching…" })).toHaveCount(0);
  },
);

catalogueTest(
  "keeps search results visible while a new sort order loads",
  async ({ page, network, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    const requestStarted = Promise.withResolvers<void>();
    const response = Promise.withResolvers<void>();
    testStack.defer(() => response.resolve());
    network.use(
      http.post("*/rest/v1/rpc/keyset_results", async () => {
        requestStarted.resolve();
        await response.promise;
        return HttpResponse.json([mockedResult]);
      }),
    );
    await page.clock.install();
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Name", exact: true }).click();
    await requestStarted.promise;
    await page.clock.fastForward(2000);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    await expect(page.getByRole("progressbar", { name: "Loading page" })).toHaveCount(0);
    await expect(page.getByRole("progressbar", { name: "Loading keysets…" })).toHaveCount(0);
    await expect(page.getByRole("progressbar", { name: "Searching…" })).toHaveCount(1);
    response.resolve();
    await expect(page.getByRole("heading", { name: mockedResultName })).toBeVisible();
    await expect(page.getByRole("heading", { name: keyset.name })).toHaveCount(0);
    await expect(page.getByRole("progressbar", { name: "Searching…" })).toHaveCount(0);
  },
);

catalogueTest(
  "reports an error if the next search fails",
  async ({ page, network, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    network.use(
      http.post("*/rest/v1/rpc/keyset_results", () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 503 }),
      ),
    );
    await page.getByRole("searchbox", { name: "Search keysets" }).fill(mockedResult.colorway);
    await expect(
      page.getByRole("heading", { name: "Search results could not be loaded" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Retry search" })).toBeVisible();
  },
);

catalogueTest(
  "clearing a pending search does not restore its results",
  async ({ page, network, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    const requestStarted = Promise.withResolvers<void>();
    const response = Promise.withResolvers<void>();
    const responseSent = Promise.withResolvers<void>();
    testStack.defer(() => response.resolve());
    network.use(
      http.post("*/rest/v1/rpc/keyset_results", async () => {
        requestStarted.resolve();
        await response.promise;
        responseSent.resolve();
        return HttpResponse.json([mockedResult]);
      }),
    );
    await page.clock.install();
    await page.getByRole("searchbox", { name: "Search keysets" }).fill(mockedResult.colorway);
    await page.clock.fastForward(300);
    await requestStarted.promise;
    await page.getByRole("button", { name: "Clear search" }).click();
    await page.clock.fastForward(300);
    await expect(
      page.getByRole("heading", { name: "Looking for a particular keyset?" }),
    ).toBeVisible();
    response.resolve();
    await responseSent.promise;
    await expect(page.getByRole("heading", { name: mockedResultName })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: keyset.name })).toHaveCount(0);
  },
);

catalogueTest(
  "a card opens its keyset using pointer and keyboard",
  { tag: "@cross-browser" },
  async ({ page, supabaseAdmin, testStack }) => {
    const designer = `Designer ${crypto.randomUUID()}`;
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack, designers: [designer] });
    const searchPath = `/search?query=${encodeURIComponent(keyset.colorway)}`;
    const detailPath = `/keysets/${keyset.id}/${encodeURIComponent(keyset.name)}`;
    await page.goto(searchPath);
    const appBar = await page.getByRole("banner").elementHandle();
    const account = await page
      .getByRole("banner")
      .getByRole("button", { name: "Settings" })
      .elementHandle();
    if (!appBar || !account) throw new Error("Application shell unavailable.");
    const card = page.getByRole("article", { name: keyset.name });
    await card.click({ position: { x: 40, y: 40 } });
    await expect(page).toHaveURL(detailPath);
    // Wait for the detail heading: until the detail renders, result cards also show designers.
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    expect(await appBar.evaluate((element) => element.isConnected)).toBe(true);
    expect(await account.evaluate((element) => element.isConnected)).toBe(true);
    await expect(page.getByText(designer, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Go back" }).click();
    await expect(page).toHaveURL(searchPath);
    expect(await appBar.evaluate((element) => element.isConnected)).toBe(true);
    expect(await account.evaluate((element) => element.isConnected)).toBe(true);
    const link = page.getByRole("link", { name: keyset.name, exact: true });
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(detailPath);
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(searchPath);
    await expect(page.getByRole("link", { name: keyset.name, exact: true })).toBeVisible();
  },
);

catalogueTest(
  "a directly opened keyset goes back to Explore",
  async ({ page, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.goto(`/keysets/${keyset.id}`);
    const back = page.getByRole("button", { name: "Go back" });
    await back.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/");

    await page.goto(`/keysets/${keyset.id}`);
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL("/");
  },
);

catalogueTest(
  "detail URLs add the current name without using it for lookup",
  async ({ page, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    const detailPath = `/keysets/${keyset.id}/${encodeURIComponent(keyset.name)}`;
    await page.goto(`/keysets/${keyset.id}?ref=shared#keyset`);
    await expect(page).toHaveURL(`${detailPath}?ref=shared#keyset`);
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://keycaplendar.eskimojo.dev${detailPath}`,
    );
    await page.goto(`/keysets/${keyset.id}/Another%20Name`);
    await expect(page).toHaveURL(detailPath);
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    await page.goto(`/keysets/not-a-real-keyset/${encodeURIComponent(keyset.name)}`);
    await expect(page.getByRole("heading", { name: "Page not found", exact: true })).toBeVisible();
  },
);

for (const revision of ["r3.10", "MK II"]) {
  catalogueTest(
    `keyset revision ${revision} appears in result links, page metadata and shared URLs`,
    async ({ page, context, supabaseAdmin: admin, testStack }) => {
      const suffix = crypto.randomUUID();
      const id = `revision-${suffix}`;
      const colorway = `Example ${suffix}`;
      const profile = `Revision ${suffix}`;
      const name = `${profile} ${colorway} ${revision}`;
      const path = `/keysets/${id}/${encodeURIComponent(name)}`;
      const canonical = `https://keycaplendar.eskimojo.dev${path}`;
      testStack.defer(async () => {
        await admin.from("profiles").delete().eq("name", profile).throwOnError();
      });
      testStack.defer(async () => {
        await admin.from("keysets").delete().eq("id", id).throwOnError();
      });
      await seedKeysets([
        {
          id,
          profile,
          colorway,
          ic_date: "2026-01-01",
          thumbnail: "",
          details: "",
          designers: testDesigners,
        },
      ]);
      await admin.from("keysets").update({ revision }).eq("id", id).throwOnError();
      await page.addInitScript(() => {
        Object.defineProperty(Navigator.prototype, "share", {
          configurable: true,
          value: undefined,
        });
      });
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.goto(`/search?query=${suffix}`);
      const link = page.getByRole("link", { name, exact: true });
      await expect(link).toHaveAttribute("href", path);
      await link.click();
      await expect(page).toHaveURL(path);
      await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
      await expect(page).toHaveTitle(`${name} | KeycapLendar`);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", canonical);
      await page.getByRole("button", { name: "Copy link to clipboard" }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(canonical);
    },
  );
}

catalogueTest(
  "names a keyset's material only when it differs from its profile's default",
  async ({ keysetDetailPages, page, searchPage, supabaseAdmin: admin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Material ${suffix}`;
    const designer = `Material designer ${suffix}`;
    const keysets = [
      { id: `pbt-${suffix}`, colorway: `Override ${suffix}`, material: "PBT" },
      { id: `abs-${suffix}`, colorway: `Default ${suffix}`, material: "ABS" },
      { id: `inherit-${suffix}`, colorway: `Inherited ${suffix}`, material: null },
    ];
    testStack.defer(async () => {
      await admin
        .from("keysets")
        .delete()
        .in(
          "id",
          keysets.map((keyset) => keyset.id),
        )
        .throwOnError();
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
      await admin.from("designers").delete().eq("username", designer).throwOnError();
    });
    await admin.from("profiles").insert({ name: profile, default_material: "ABS" }).throwOnError();
    await admin.from("designers").insert({ username: designer }).throwOnError();
    await seedKeysets(
      keysets.map((keyset) => ({
        ...keyset,
        profile,
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        designers: [designer],
      })),
    );

    await page.goto(`/search?query=${suffix}`);
    await expect(
      searchPage.getResultHeading({ ...keysets[0]!, profile, non_default_material: "PBT" }),
    ).toBeVisible();
    for (const keyset of keysets.slice(1)) {
      await expect(
        searchPage.getResultHeading({ ...keyset, profile, non_default_material: null }),
      ).toBeVisible();
    }

    const heading = searchPage.getResultHeading({
      ...keysets[0]!,
      profile,
      non_default_material: "PBT",
    });
    await searchPage.search.fill(`${profile} PBT ${keysets[0]!.colorway}`);
    await expect(heading).toBeVisible();

    const detail = keysetDetailPages.getKeyset({
      ...keysets[0]!,
      profile,
      revision: null,
      non_default_material: "PBT",
    });
    await detail.goto();
    await expect(detail.heading).toBeVisible();
  },
);

catalogueTest(
  "renamed keysets replace stale encoded detail names without adding a Back entry",
  async ({ page, supabaseAdmin: admin, testStack }) => {
    const suffix = crypto.randomUUID();
    const id = `renamed-${suffix}`;
    const colorway = `Original / 50% + #? café ${suffix}`;
    const latestColorway = `Renamed / 50% + #? café ${suffix}`;
    const profile = `Renamed ${suffix}`;
    const name = `${profile} ${colorway}`;
    const latestName = `${profile} ${latestColorway}`;
    const searchUrl = `/search?query=${suffix}`;
    testStack.defer(async () => {
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await admin.from("keysets").delete().eq("id", id).throwOnError();
    });
    await seedKeysets([
      {
        id,
        profile,
        colorway,
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      },
    ]);
    await page.goto(searchUrl);
    const link = page.getByRole("link", { name, exact: true });
    await expect(link).toHaveAttribute("href", `/keysets/${id}/${encodeURIComponent(name)}`);
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(searchUrl);
    await admin
      .from("keysets")
      .update({ colorway: latestColorway })
      .eq("id", id)
      .select("id")
      .single()
      .throwOnError();
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(`/keysets/${id}/${encodeURIComponent(latestName)}`);
    await expect(page.getByRole("heading", { name: latestName, level: 1 })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: latestName, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(searchUrl);
    await expect(page.getByRole("main")).toBeFocused();
  },
);

catalogueTest(
  "signed-out detail offers only copying and seed-colour actions",
  async ({ page, preferences, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, "share", { configurable: true, value: undefined });
    });
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`/keysets/${keyset.id}?ref=shared#keyset`);
    await expect(page.getByRole("heading", { name: keyset.name, level: 1 })).toBeVisible();
    const toolbar = page.getByRole("toolbar", { name: "Keyset actions" });
    await expect(toolbar).toBeVisible();
    await expect(toolbar.getByRole("button")).toHaveCount(2);
    await expect(toolbar.getByRole("button", { name: "Seed colour" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Favourite", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Hidden", exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Edit keyset" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Search", exact: true })).toHaveCount(0);
    await toolbar.getByRole("button", { name: "Copy link to clipboard" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Link copied to clipboard.", { exact: true })).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(
      `https://keycaplendar.eskimojo.dev/keysets/${keyset.id}/${encodeURIComponent(keyset.name)}`,
    );
    await toolbar.getByRole("button", { name: "Seed colour" }).click();
    await preferences.open();
    await preferences.seedTab.click();
    await expect(preferences.hexColour).toHaveValue(ownSeedColour.slice(1).toUpperCase());
    await page.getByRole("button", { name: "Done" }).click();
    await page.setViewportSize({ width: 905, height: 800 });
    await expect(toolbar).toBeVisible();
    await expect(toolbar.getByRole("button")).toHaveCount(2);
    await expect(page.getByRole("link", { name: "Search", exact: true })).toBeVisible();
  },
);

authenticatedTest(
  "mobile detail replaces navigation until the user returns",
  async ({ page, preferences, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await expect(page.getByRole("link", { name: "Search", exact: true })).toBeVisible();
    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    await expect(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Search", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Seed colour" }).click();
    await expect(page.context()).toHaveCookie(
      "keycaplendar-seed_color",
      encodeURIComponent(ownSeedColour),
    );
    await preferences.open();
    await preferences.seedTab.click();
    await expect(preferences.hexColour).toHaveValue(ownSeedColour.slice(1).toUpperCase());
    await page.getByRole("button", { name: "Done" }).click();
    await page.setViewportSize({ width: 905, height: 800 });
    await expect(page.getByRole("link", { name: "Search", exact: true })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 800 });
    await expect(page.getByRole("link", { name: "Search", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Go back" }).click();
    await expect(page.getByRole("link", { name: "Search", exact: true })).toBeVisible();
    await expect(page.getByRole("main")).toBeFocused();
    await page.goto("/keysets/not-a-real-keyset");
    await expect(page.getByRole("link", { name: "Search", exact: true })).toBeVisible();
  },
);

authenticatedTest(
  "preloads saved-set status before showing the detail toolbar",
  async ({ page, network, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    const requestStarted = Promise.withResolvers<void>();
    using response = createDisposablePromise();
    network.use(
      http.get("*/rest/v1/user_keysets", async () => {
        requestStarted.resolve();
        await response.promise;
        return HttpResponse.json([{ category: "hidden" }]);
      }),
    );

    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    await requestStarted.promise;
    await expect(page.getByRole("toolbar", { name: "Keyset actions" })).toHaveCount(0);
    response.resolve();
    await expect(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Hidden" })).toBePressed();
    await expect(page.getByRole("button", { name: "Favourite" })).not.toBePressed();
    await expect(page.getByRole("button", { name: "Seed colour" })).toBeVisible();
  },
);

authenticatedTest(
  "mobile detail keeps the seed action available while saved-set status fails and retries",
  async ({ page, network, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    await page.setViewportSize({ width: 390, height: 800 });
    using response = createDisposablePromise();
    let failing = true;
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    network.use(
      http.get("*/rest/v1/user_keysets", async () => {
        await response.promise;
        return failing
          ? HttpResponse.json({ message: "Unavailable" }, { status: 400 })
          : HttpResponse.json([]);
      }),
    );
    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    response.resolve();
    await expect(
      page
        .getByRole("region", { name: "Notifications" })
        .getByText("Could not load saved-set status.", { exact: true }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Seed colour" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Search", exact: true })).toHaveCount(0);
    failing = false;
    await page.getByRole("button", { name: "Retry" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Favourite", exact: true })).toBeVisible();
    await expect(page.getByText("Could not load saved-set status.", { exact: true })).toHaveCount(
      0,
    );
  },
);

authenticatedTest(
  "detail saved sets persist independently",
  async ({ page, supabaseAdmin, testUser, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    async function savedCategories() {
      const { data, error } = await supabaseAdmin
        .from("user_keysets")
        .select("category")
        .eq("user_id", testUser.id)
        .eq("keyset_id", keyset.id);
      if (error) throw error;
      return data.map(({ category }) => category).toSorted();
    }
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    const favourite = page.getByRole("button", { name: "Favourite", exact: true });
    const hidden = page.getByRole("button", { name: "Hidden", exact: true });
    await expect(favourite).not.toBePressed();
    await favourite.focus();
    await page.keyboard.press("Space");
    await expect(favourite).toHaveAttribute("aria-disabled", "false");
    await expect(favourite).toBePressed();
    await hidden.click();
    await expect(hidden).toHaveAttribute("aria-disabled", "false");
    await expect(hidden).toBePressed();
    await expect.poll(savedCategories).toEqual(["favorites", "hidden"]);
    await page.reload();
    await expect(favourite).toBePressed();
    await expect(hidden).toBePressed();
    await favourite.click();
    await expect(favourite).toHaveAttribute("aria-disabled", "false");
    await expect(favourite).not.toBePressed();
    await expect.poll(savedCategories).toEqual(["hidden"]);
    await page.reload();
    await expect(favourite).not.toBePressed();
    await expect(hidden).toBePressed();
  },
);

authenticatedTest(
  "hidden sets disappear from search and return when unhidden",
  async ({ page, supabaseAdmin, testUser, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    async function isHidden() {
      const { count, error } = await supabaseAdmin
        .from("user_keysets")
        .select("*", { count: "exact", head: true })
        .eq("user_id", testUser.id)
        .eq("keyset_id", keyset.id)
        .eq("category", "hidden");
      if (error) throw error;
      return count === 1;
    }
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    const hidden = page.getByRole("button", { name: "Hidden", exact: true });
    await hidden.click();
    await expect(hidden).toBePressed();
    await expect(hidden).toHaveAttribute("aria-disabled", "false");
    await expect.poll(isHidden).toBe(true);

    await page.goBack();
    await expect(page.getByRole("heading", { name: "No keysets found" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "No keysets found" })).toBeVisible();
    await page.getByRole("link", { name: "My Sets", exact: true }).click();
    await expect(page).toHaveURL(/\/my-sets\/favorites(?:\?|$)/);
    await expect(page.getByRole("heading", { name: "No favourite sets yet" })).toBeVisible();
    await page.getByRole("link", { name: "Hidden", exact: true }).click();
    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    await hidden.click();
    await expect(hidden).not.toBePressed();
    await expect(hidden).toHaveAttribute("aria-disabled", "false");
    await expect.poll(isHidden).toBe(false);
    await page.goBack();
    await expect(page).toHaveURL(/\/my-sets\/hidden(?:\?|$)/);
    await expect(page.getByRole("heading", { name: "No hidden sets yet" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/my-sets\/favorites(?:\?|$)/);
    await expect(page.getByRole("heading", { name: "No favourite sets yet" })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/search" &&
        [...url.searchParams].length === 1 &&
        url.searchParams.get("query") === keyset.colorway,
    );
    await expect(page.getByRole("link", { name: keyset.name, exact: true })).toBeVisible();
  },
);

authenticatedTest(
  "excludes only the current account's hidden sets before limiting search results",
  async ({ page, browser, supabaseAdmin: admin, testUser, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Hidden search ${suffix}`;
    const ids = [
      `hidden-${suffix}-0`,
      `hidden-${suffix}-1`,
      ...Array.from({ length: 24 }, (_, index) => `hidden-${suffix}-${index + 2}`),
    ] as const;
    const name = (index: number) => `${profile} Set ${String(index).padStart(2, "0")}`;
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
    await seedKeysets(
      ids.map((id, index) => ({
        id,
        profile,
        colorway: `Set ${String(index).padStart(2, "0")}`,
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      })),
    );
    const { data: other, error } = await admin.auth.admin.createUser({
      email: `e2e-${crypto.randomUUID()}@example.com`,
      password: crypto.randomUUID(),
      email_confirm: true,
    });
    if (error) throw error;
    testStack.defer(async () => {
      const { error: deleteError } = await admin.auth.admin.deleteUser(other.user.id);
      if (deleteError) throw deleteError;
    });
    await admin
      .from("user_keysets")
      .insert([
        { user_id: testUser.id, keyset_id: ids[0], category: "hidden" },
        { user_id: other.user.id, keyset_id: ids[1], category: "hidden" },
      ])
      .throwOnError();

    const url = `/search?query=${encodeURIComponent(profile)}&sortBy=name&sortDir=asc&groupBy=none`;
    await page.goto(url);
    const headings = page.getByRole("article").getByRole("heading");
    await expect(headings).toHaveCount(24);
    await expect(headings.first()).toHaveText(name(1));
    await expect(headings.last()).toHaveText(name(24));

    const guest = await browser.newContext();
    testStack.defer(() => guest.close());
    const guestPage = await guest.newPage();
    await guestPage.goto(url);
    const guestHeadings = guestPage.getByRole("article").getByRole("heading");
    await expect(guestHeadings).toHaveCount(24);
    await expect(guestHeadings.first()).toHaveText(name(0));
    await expect(guestHeadings.last()).toHaveText(name(23));
  },
);

authenticatedTest(
  "failed detail toggle restores its selection",
  async ({ page, network, testStack, supabaseAdmin }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    const response = Promise.withResolvers<void>();
    testStack.defer(() => response.resolve());
    network.use(
      mockServerFn(serverFns["src/shared/lib/keysets/saved.ts"].addUserKeyset, async () => {
        await response.promise;
        throw new Error("Save unavailable");
      }),
    );
    await page.goto(`/keysets/${keyset.id}`);
    const hidden = page.getByRole("button", { name: "Hidden", exact: true });
    await expect(hidden).not.toBePressed();
    await hidden.click();
    await expect(hidden).toBePressed();
    await expect(hidden).toHaveAttribute("aria-disabled", "false");
    response.resolve();
    await expect(hidden).not.toBePressed();
    await expect(page.getByText("Could not update this keyset. Please try again.")).toBeVisible();
  },
);

authenticatedTest(
  "debounces rapid detail toggles before sending a save",
  async ({ page, network, supabaseAdmin, testUser, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    let saves = 0;
    network.use(
      http.post(serverFns["src/shared/lib/keysets/saved.ts"].addUserKeyset.url, () => {
        saves += 1;
        return passthrough();
      }),
      http.post(serverFns["src/shared/lib/keysets/saved.ts"].removeUserKeyset.url, () => {
        saves += 1;
        return passthrough();
      }),
    );
    await page.goto(`/keysets/${keyset.id}`);
    const favourite = page.getByRole("button", { name: "Favourite", exact: true });
    await expect(favourite).not.toBePressed();
    await page.clock.pauseAt(new Date());
    await favourite.click();
    await expect(favourite).toBePressed();
    await page.clock.runFor(200);
    await favourite.click();
    await expect(favourite).not.toBePressed();
    await page.clock.runFor(200);
    await favourite.click();
    await expect(favourite).toBePressed();
    await page.clock.runFor(399);
    expect(saves).toBe(0);
    await page.clock.runFor(1);
    await expect
      .poll(async () => {
        const { data, error } = await supabaseAdmin
          .from("user_keysets")
          .select("category")
          .eq("user_id", testUser.id)
          .eq("keyset_id", keyset.id)
          .eq("category", "favorites");
        if (error) throw error;
        return data.length;
      })
      .toBe(1);
    expect(saves).toBe(1);
  },
);

authenticatedTest(
  "debounced categories save independently and skip reverted changes",
  async ({ page, network, supabaseAdmin, testUser, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    let saves = 0;
    network.use(
      http.post(serverFns["src/shared/lib/keysets/saved.ts"].addUserKeyset.url, () => {
        saves += 1;
        return passthrough();
      }),
      http.post(serverFns["src/shared/lib/keysets/saved.ts"].removeUserKeyset.url, () => {
        saves += 1;
        return passthrough();
      }),
    );
    await page.goto(`/keysets/${keyset.id}`);
    const favourite = page.getByRole("button", { name: "Favourite", exact: true });
    const hidden = page.getByRole("button", { name: "Hidden", exact: true });
    await page.clock.pauseAt(new Date());
    await favourite.click();
    await hidden.click();
    await favourite.click();
    await expect(favourite).not.toBePressed();
    await expect(hidden).toBePressed();
    await page.clock.runFor(500);
    await expect
      .poll(async () => {
        const { data, error } = await supabaseAdmin
          .from("user_keysets")
          .select("category")
          .eq("user_id", testUser.id)
          .eq("keyset_id", keyset.id);
        if (error) throw error;
        return data.map(({ category }) => category);
      })
      .toEqual(["hidden"]);
    expect(saves).toBe(1);
  },
);

authenticatedTest(
  "leaving detail submits a debounced change",
  async ({ page, network, supabaseAdmin, testUser, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    const started = Promise.withResolvers<void>();
    network.use(
      http.post(serverFns["src/shared/lib/keysets/saved.ts"].addUserKeyset.url, () => {
        started.resolve();
        return passthrough();
      }),
    );
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    await page.clock.pauseAt(new Date());
    await page.getByRole("button", { name: "Favourite", exact: true }).click();
    await page.goBack();
    await started.promise;
    await expect
      .poll(async () => {
        const { data, error } = await supabaseAdmin
          .from("user_keysets")
          .select("category")
          .eq("user_id", testUser.id)
          .eq("keyset_id", keyset.id)
          .eq("category", "favorites");
        if (error) throw error;
        return data.length;
      })
      .toBe(1);
  },
);

authenticatedTest(
  "detail toggles stay responsive and coalesce rapid changes",
  async ({ page, network, supabaseAdmin, testUser, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    const started = Promise.withResolvers<void>();
    using response = createDisposablePromise();
    let removeStarted = false;
    let addCount = 0;
    network.use(
      http.post(serverFns["src/shared/lib/keysets/saved.ts"].addUserKeyset.url, async () => {
        addCount += 1;
        if (addCount === 1) {
          started.resolve();
          await response.promise;
        }
        return passthrough();
      }),
      http.post(serverFns["src/shared/lib/keysets/saved.ts"].removeUserKeyset.url, () => {
        removeStarted = true;
        return passthrough();
      }),
    );
    await page.goto(`/search?query=${encodeURIComponent(keyset.colorway)}`);
    await page.getByRole("link", { name: keyset.name, exact: true }).click();
    const favourite = page.getByRole("button", { name: "Favourite", exact: true });
    const hidden = page.getByRole("button", { name: "Hidden", exact: true });
    await expect(favourite).toHaveCount(1);
    await page.clock.pauseAt(new Date());
    await favourite.click();
    // Saving passes through zero-delay timers after the debounce, which a paused clock holds back.
    await expect
      .poll(async () => {
        await page.clock.runFor(100);
        return addCount;
      })
      .toBe(1);
    await started.promise;
    await expect(favourite).toBePressed();
    await favourite.click();
    await expect(favourite).not.toBePressed();
    await hidden.click();
    await expect(hidden).toBePressed();
    await favourite.click();
    await expect(favourite).toBePressed();
    await page.clock.runFor(400);
    expect(removeStarted).toBe(false);
    // Let the remaining saves and query updates run in real time.
    await page.clock.resume();
    response.resolve();
    await expect
      .poll(async () => {
        const { data, error } = await supabaseAdmin
          .from("user_keysets")
          .select("category")
          .eq("user_id", testUser.id)
          .eq("keyset_id", keyset.id);
        if (error) throw error;
        return data.map(({ category }) => category).toSorted();
      })
      .toEqual(["favorites", "hidden"]);
    await page.goBack();
    await expect(page.getByRole("heading", { name: "No keysets found" })).toBeVisible();
    expect(removeStarted).toBe(false);
    expect(addCount).toBe(2);
    await page.goForward();
    await expect(favourite).toBePressed();
    await expect(hidden).toBePressed();
  },
);

authenticatedTest(
  "a failed queued toggle restores the last successful selection",
  async ({ page, network, supabaseAdmin, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    const started = Promise.withResolvers<void>();
    using response = createDisposablePromise();
    network.use(
      http.post(
        serverFns["src/shared/lib/keysets/saved.ts"].addUserKeyset.url,
        async () => {
          started.resolve();
          await response.promise;
          return passthrough();
        },
        { once: true },
      ),
      mockServerFn(serverFns["src/shared/lib/keysets/saved.ts"].removeUserKeyset, () => {
        throw new Error("Save unavailable");
      }),
    );
    await page.goto(`/keysets/${keyset.id}`);
    const favourite = page.getByRole("button", { name: "Favourite", exact: true });
    await favourite.click();
    await started.promise;
    await favourite.click();
    await expect(favourite).not.toBePressed();
    response.resolve();
    await expect(page.getByText("Could not update this keyset. Please try again.")).toBeVisible();
    await expect(favourite).toBePressed();
    await page.reload();
    await expect(favourite).toBePressed();
  },
);

authenticatedTest(
  "a failed save does not discard a newer selection",
  async ({ page, network, supabaseAdmin, testUser, testStack }) => {
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
    const firstStarted = Promise.withResolvers<void>();
    const latestStarted = Promise.withResolvers<void>();
    using firstResponse = createDisposablePromise();
    using latestResponse = createDisposablePromise();
    let attempts = 0;
    network.use(
      mockServerFn(serverFns["src/shared/lib/keysets/saved.ts"].addUserKeyset, async () => {
        attempts += 1;
        if (attempts === 1) {
          firstStarted.resolve();
          await firstResponse.promise;
          throw new Error("Save unavailable");
        }
        latestStarted.resolve();
        await latestResponse.promise;
        return passthrough();
      }),
    );
    await page.goto(`/keysets/${keyset.id}`);
    const favourite = page.getByRole("button", { name: "Favourite", exact: true });
    await favourite.click();
    await firstStarted.promise;
    await favourite.click();
    await favourite.click();
    await expect(favourite).toBePressed();
    firstResponse.resolve();
    await latestStarted.promise;
    await expect(page.getByText("Could not update this keyset. Please try again.")).toBeVisible();
    await expect(favourite).toBePressed();
    await expect(favourite).toHaveAttribute("aria-disabled", "false");
    latestResponse.resolve();
    await expect
      .poll(async () => {
        const { data, error } = await supabaseAdmin
          .from("user_keysets")
          .select("category")
          .eq("user_id", testUser.id)
          .eq("keyset_id", keyset.id)
          .eq("category", "favorites");
        if (error) throw error;
        return data.length;
      })
      .toBe(1);
    await page.reload();
    await expect(favourite).toBePressed();
  },
);

catalogueTest(
  "keyset detail loads its name and stored palette",
  async ({ page, supabaseAdmin: admin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Detail profile ${suffix}`;
    const colouredId = `detail-coloured-${suffix}`;
    const plainId = `detail-plain-${suffix}`;
    testStack.defer(async () => {
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await admin.from("keysets").delete().in("id", [colouredId, plainId]).throwOnError();
    });
    await admin.from("profiles").insert({ name: profile }).throwOnError();
    await seedKeysets([
      {
        id: colouredId,
        profile,
        colorway: "Colour",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        seed_color: "#6750a4",
        designers: testDesigners,
      },
      {
        id: plainId,
        profile,
        colorway: "Plain",
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      },
    ]);

    const response = await page.goto(`/keysets/${colouredId}`);
    if (!response) throw new Error("Keyset document response unavailable.");
    const html = await response.text();
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain("/palettes/v4/tonal/6750a4.css");
    expect(head).toContain("/harmonized-colors/v3/tonal/6750a4.css");
    await expect(page.getByRole("heading", { name: `${profile} Colour`, level: 1 })).toBeVisible();

    await page.goto(`/keysets/${plainId}`);
    await expect(page.getByRole("heading", { name: `${profile} Plain`, level: 1 })).toBeVisible();
    await page.goto(`/keysets/missing-${suffix}`);
    await expect(page.getByRole("heading", { name: "Page not found", level: 1 })).toBeVisible();
  },
);

catalogueTest(
  "shows catalogue results without suggestions and keeps recent searches",
  async ({ searchPage, supabaseAdmin: admin, testStack, page }) => {
    const suffix = crypto.randomUUID();
    const profile = `Suggestion profile ${suffix}`;
    const colorway = `Peach ${suffix}`;
    const id = `suggestion-${suffix}`;
    const fullName = `${profile} ${colorway}`;
    testStack.defer(async () => {
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await admin.from("keysets").delete().eq("id", id).throwOnError();
    });
    await admin.from("profiles").insert({ name: profile }).throwOnError();
    await seedKeysets([
      {
        id,
        profile,
        colorway,
        ic_date: "2026-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      },
    ]);

    await searchPage.goto();
    await page.evaluate(() =>
      localStorage.setItem("keycaplendar.search-history", JSON.stringify(["Peach history"])),
    );
    await page.reload();
    await page.waitForLoadState("networkidle");
    await searchPage.search.fill("Peach");
    await expect(page.getByRole("button", { name: "Peach history", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: fullName })).toBeVisible();
    await expect(page.getByRole("group", { name: "Recent searches" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Keyset suggestions" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: fullName, exact: true })).toHaveCount(0);
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("button", { name: "Peach history", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(searchPage.search).toHaveValue("Peach history");
    await expect(searchPage.search).toBeFocused();
  },
);

catalogueTest(
  "finds short profiles with a typing mistake",
  async ({ page, supabaseAdmin, testStack }) => {
    // A rare profile keeps the set among the first results in any catalogue.
    const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack, profile: "JQV" });
    await page.goto("/search?query=jyv");
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
    await page.goto("/search?query=wqv");
    await expect(page.getByRole("heading", { name: keyset.name })).toBeVisible();
  },
);

catalogueTest(
  "groups search matches independently of their sort and preserves grouping on reload",
  async ({ page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Grouping ${suffix}`;
    const keysets = [
      { colorway: "Alpha", gb_launch: "2024-07-01" },
      { colorway: "Beta", gb_launch: "2020-01-01" },
      { colorway: "Delta", gb_launch: null },
      { colorway: "Gamma", gb_launch: "2024-07-18" },
    ].map((keyset) => ({
      ...keyset,
      id: `grouping-${suffix}-${keyset.colorway}`,
      profile,
      ic_date: "2019-10-31",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    }));
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      const ids = keysets.map(({ id }) => id);
      await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
    });
    await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
    await seedKeysets(keysets);
    let requests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/rpc/search_keysets")) requests += 1;
    });
    const query = encodeURIComponent(profile);
    await page.goto(`/search?query=${query}&sortBy=name`);
    await expect(page.getByRole("article")).toHaveCount(4);
    const initialRequests = requests;
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    const grouping = page.getByRole("combobox", { name: "Group by" });
    await grouping.click();
    await page.getByRole("option", { name: "Group-buy month" }).click();
    await expect(page).toHaveURL(/groupBy=gb_launch/);
    const headings = page.getByRole("main").getByRole("heading");
    await expect(headings).toHaveText([
      "Search results",
      "January 2020 (1)",
      `${profile} Beta`,
      "July 2024 (2)",
      `${profile} Alpha`,
      `${profile} Gamma`,
      "No date (1)",
      `${profile} Delta`,
    ]);
    expect(requests).toBe(initialRequests);
    await expect(page.getByRole("combobox", { name: "Sort by" })).toHaveValue("Name");
    await page.getByRole("button", { name: "Z-A" }).click();
    await expect(grouping).toHaveValue("Group-buy month");
    await page.reload();
    await expect(page.getByRole("heading", { name: "July 2024" })).toBeVisible();
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await expect(grouping).toHaveValue("Group-buy month");
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Best match" }).click();
    await expect(grouping).toHaveValue("None");
    await expect(page.getByRole("heading", { name: "July 2024" })).toHaveCount(0);
    await grouping.click();
    await expect(page.getByRole("option", { name: "Default", exact: true })).toHaveCount(0);
    await page.getByRole("option", { name: "IC month" }).click();
    await expect(page.getByRole("heading", { name: "October 2019" })).toBeVisible();
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Name", exact: true }).click();
    await expect(grouping).toHaveValue("Profile");
    await grouping.click();
    await page.getByRole("option", { name: "None", exact: true }).click();
    await expect(page.getByRole("article").getByRole("heading", { level: 2 })).toHaveCount(4);
    await expect(page.getByRole("heading", { name: "July 2024" })).toHaveCount(0);
  },
);

catalogueTest(
  "designer grouping repeats collaborations without breaking grid or detail transitions",
  async ({ page, supabaseAdmin: admin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Designer grouping ${suffix}`;
    const designer = `Designer ${suffix}`;
    const collaborator = `Collaborator ${suffix}`;
    const alphaId = `designer-alpha-${suffix}`;
    const betaId = `designer-beta-${suffix}`;
    const thumbnail = "https://keyset-transition.test/thumbnail.png";
    await page.route(thumbnail, (route) =>
      route.fulfill({ path: "test/common/fixtures/kat-lich.png", contentType: "image/png" }),
    );
    testStack.defer(async () => {
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
      await admin
        .from("designers")
        .delete()
        .in("username", [designer, collaborator])
        .throwOnError();
    });
    testStack.defer(async () => {
      await admin.from("keysets").delete().in("id", [alphaId, betaId]).throwOnError();
    });
    await admin.from("profiles").insert({ name: profile }).throwOnError();
    await admin
      .from("designers")
      .insert([{ username: designer }, { username: collaborator }])
      .throwOnError();
    await seedKeysets([
      {
        id: alphaId,
        profile,
        colorway: "Alpha",
        ic_date: "2026-01-01",
        thumbnail,
        details: "",
        designers: [designer, collaborator],
      },
      {
        id: betaId,
        profile,
        colorway: "Beta",
        ic_date: "2026-01-01",
        thumbnail,
        details: "",
        designers: [collaborator],
      },
    ]);

    const transitions: Array<string> = [];
    interface TransitionPoint {
      x: number;
      y: number;
    }
    interface SharedElementTransition {
      from: TransitionPoint;
      to: TransitionPoint;
    }
    const mediaTransitions: Array<SharedElementTransition> = [];
    const detailsTransitions: Array<boolean> = [];
    page.on("console", (message) => {
      if (message.text().startsWith("designer-transition:")) transitions.push(message.text());
      if (message.text().startsWith("designer-media:")) {
        mediaTransitions.push(JSON.parse(message.text().slice("designer-media:".length)));
      }
      if (message.text().startsWith("designer-details:")) {
        detailsTransitions.push(JSON.parse(message.text().slice("designer-details:".length)));
      }
    });
    await page.addInitScript(
      ({ mediaName, detailsName }) => {
        // This helper must be serialised with the browser init script.
        function observe(transition: ViewTransition, scope: string) {
          void transition.ready.then(
            () => {
              console.debug(`designer-transition:${scope}:ready`);
              if (scope !== "document") return;
              for (const { name, event } of [
                { name: mediaName, event: "designer-media" },
                { name: detailsName, event: "designer-details" },
              ]) {
                const groupEffect = document
                  .getAnimations()
                  .map((animation) => animation.effect)
                  .find(
                    (effect): effect is KeyframeEffect =>
                      effect instanceof KeyframeEffect &&
                      effect.pseudoElement === `::view-transition-group(${name})`,
                  );
                if (event === "designer-details") {
                  console.debug(`${event}:${Boolean(groupEffect)}`);
                  continue;
                }
                const frames = groupEffect?.getKeyframes();
                const first = frames?.[0]?.transform;
                const last = frames?.at(-1)?.transform;
                if (typeof first !== "string" || typeof last !== "string") {
                  throw new Error(`Missing shared transition keyframes for ${name}.`);
                }
                const from = new DOMMatrix(first);
                const to = new DOMMatrix(last);
                console.debug(
                  `${event}:${JSON.stringify({
                    from: { x: from.m41, y: from.m42 },
                    to: { x: to.m41, y: to.m42 },
                  })}`,
                );
              }
            },
            (error: unknown) => console.error("Designer transition failed.", error),
          );
        }
        const elementTransition = Element.prototype.startViewTransition;
        if (!elementTransition) throw new Error("Scoped view transitions are unavailable.");
        Element.prototype.startViewTransition = new Proxy(elementTransition, {
          apply(target, receiver: Element, args) {
            const transition: ViewTransition = Reflect.apply(target, receiver, args);
            observe(transition, "grid");
            return transition;
          },
        });
        // oxlint-disable-next-line typescript/unbound-method
        document.startViewTransition = new Proxy(document.startViewTransition, {
          apply(target, receiver: Document, args) {
            const transition: ViewTransition = Reflect.apply(target, receiver, args);
            observe(transition, "document");
            return transition;
          },
        });
      },
      {
        mediaName: `${keysetTransitionName(alphaId)}-media`,
        detailsName: `${keysetTransitionName(alphaId)}-details`,
      },
    );
    const query = encodeURIComponent(profile);
    await page.goto(`/search?query=${query}&sortBy=name`);
    await expect(page.getByRole("article")).toHaveCount(2);
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    const grouping = page.getByRole("combobox", { name: "Group by" });
    await grouping.click();
    await page.getByRole("option", { name: "Designer", exact: true }).click();
    await expect(page).toHaveURL(/groupBy=designer/);
    await expect(page.getByRole("article", { name: `${profile} Alpha` })).toHaveCount(2);
    await expect(page.getByRole("article", { name: `${profile} Beta` })).toHaveCount(1);
    await expect(
      page.getByRole("region", { name: "Search results", exact: true }).getByRole("status"),
    ).toContainText("Top 2 matches");
    await expect.poll(() => transitions).toContain("designer-transition:grid:ready");
    await page.reload();
    await expect(page.getByRole("article")).toHaveCount(3);
    const copies = page.getByRole("article", { name: `${profile} Alpha` });
    const lastLink = copies.last().getByRole("link", { name: `${profile} Alpha`, exact: true });
    await lastLink.scrollIntoViewIfNeeded();
    const clickedImage = await copies.last().getByRole("img").boundingBox();
    if (!clickedImage) throw new Error("Clicked card image unavailable.");
    await lastLink.click();
    await expect(page.getByRole("heading", { name: `${profile} Alpha`, level: 1 })).toBeVisible();
    await expect.poll(() => transitions).toContain("designer-transition:document:ready");
    await expect.poll(() => mediaTransitions.length).toBe(1);
    expect(mediaTransitions[0]?.from.x).toBeCloseTo(clickedImage.x, 0);
    expect(mediaTransitions[0]?.from.y).toBeCloseTo(clickedImage.y, 0);
    await page.reload();
    await expect(page.getByRole("heading", { name: `${profile} Alpha`, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(copies).toHaveCount(2);
    await expect.poll(() => mediaTransitions.length).toBe(2);
    const returnedImage = await copies.last().getByRole("img").boundingBox();
    if (!returnedImage) throw new Error("Returned card image unavailable.");
    expect(mediaTransitions[1]?.to.x).toBeCloseTo(returnedImage.x, 0);
    expect(mediaTransitions[1]?.to.y).toBeCloseTo(returnedImage.y, 0);
    await page.goForward();
    await expect(page.getByRole("heading", { name: `${profile} Alpha`, level: 1 })).toBeVisible();
    await expect.poll(() => mediaTransitions.length).toBe(3);
    expect(mediaTransitions[2]?.from.x).toBeCloseTo(returnedImage.x, 0);
    expect(mediaTransitions[2]?.from.y).toBeCloseTo(returnedImage.y, 0);
    await page.goBack();
    await expect(copies).toHaveCount(2);
    await expect.poll(() => mediaTransitions.length).toBe(4);
    const firstLink = copies.first().getByRole("link", { name: `${profile} Alpha`, exact: true });
    await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText(`${collaborator} (2)`);
    await firstLink.scrollIntoViewIfNeeded();
    const firstImage = await copies.first().getByRole("img").boundingBox();
    if (!firstImage) throw new Error("First card image unavailable.");
    await firstLink.focus();
    await firstLink.press("Enter");
    await expect(page.getByRole("heading", { name: `${profile} Alpha`, level: 1 })).toBeVisible();
    await expect.poll(() => mediaTransitions.length).toBe(5);
    expect(mediaTransitions[4]?.from.x).toBeCloseTo(firstImage.x, 0);
    expect(mediaTransitions[4]?.from.y).toBeCloseTo(firstImage.y, 0);
    await expect
      .poll(
        () => transitions.filter((event) => event === "designer-transition:document:ready").length,
      )
      .toBe(5);

    await admin
      .from("designs")
      .delete()
      .eq("keyset_id", alphaId)
      .eq("designer_name", collaborator)
      .throwOnError();
    await page.reload();
    await expect(page.getByRole("heading", { name: `${profile} Alpha`, level: 1 })).toBeVisible();
    await page.goBack();
    await expect(copies).toHaveCount(1);
    await expect.poll(() => mediaTransitions.length).toBe(6);
    const remainingImage = await copies.getByRole("img").boundingBox();
    if (!remainingImage) throw new Error("Remaining card image unavailable.");
    expect(mediaTransitions[5]?.to.x).toBeCloseTo(remainingImage.x, 0);
    expect(mediaTransitions[5]?.to.y).toBeCloseTo(remainingImage.y, 0);
    await expect.poll(() => detailsTransitions.length).toBe(6);
    expect(detailsTransitions).not.toContain(true);
  },
);

catalogueTest(
  "sorts all search matches before limiting results",
  async ({ page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const profile = `Sort test ${suffix}`;
    const ids = Array.from({ length: 26 }, (_, index) => `sort-${suffix}-${index}`);
    const name = (index: number) => `${profile} Set ${String(index).padStart(2, "0")}`;
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
    });
    await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
    await seedKeysets(
      ids.map((id, index) => ({
        id,
        profile,
        colorway: `Set ${String(index).padStart(2, "0")}`,
        ic_date: `2026-01-${String(index + 1).padStart(2, "0")}`,
        gb_launch: index < 23 ? `2026-02-${String(index + 1).padStart(2, "0")}` : null,
        gb_end: index < 23 ? `2026-03-${String(26 - index).padStart(2, "0")}` : null,
        thumbnail: "",
        details: "",
        designers: testDesigners,
      })),
    );

    await page.goto(`/search?query=${encodeURIComponent(profile)}`);
    const headings = page.getByRole("article").getByRole("heading");
    await expect(headings).toHaveCount(24);
    const sort = page.getByRole("button", { name: "Sort", exact: true });
    await sort.click();
    const field = page.getByRole("combobox", { name: "Sort by" });
    await expect(field).toHaveValue("Best match");
    const grouping = page.getByRole("combobox", { name: "Group by" });
    await expect(grouping).toHaveValue("None");
    await field.click();
    await page.getByRole("option", { name: "Name", exact: true }).click();
    await expect(grouping).toHaveValue("Profile");
    await expect(page.getByRole("heading", { name: `${profile} (26)`, exact: true })).toBeVisible();
    await grouping.click();
    await page.getByRole("option", { name: "None", exact: true }).click();
    await expect(page.getByRole("heading", { name: `${profile} (26)`, exact: true })).toHaveCount(
      0,
    );
    await grouping.click();
    await page.getByRole("option", { name: "Profile", exact: true }).click();
    await page.getByRole("button", { name: "Z-A" }).click();
    await expect(headings.first()).toHaveText(name(25));
    await expect(headings.last()).toHaveText(name(2));
    await expect(
      page.locator(".text-pulse__content").filter({ hasText: /^Top 24 matches$/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sort", exact: true }),
    ).toHaveAccessibleDescription("Sort settings changed");
    await page.reload();
    await expect(headings.first()).toHaveText(name(25));
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Group-buy launch" }).click();
    await expect(page.getByRole("heading", { name: "February 2026" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "No date" })).toBeVisible();
    await expect(headings.first()).toHaveText(name(22));
    await expect(headings.last()).toHaveText(name(23));
    await page.getByRole("button", { name: "Oldest" }).click();
    await expect(headings.first()).toHaveText(name(0));
    await expect(headings.last()).toHaveText(name(23));
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Group-buy end" }).click();
    await expect(page).toHaveURL(/sortBy=gb_end/);
    await expect(grouping).toHaveValue("Group-buy month");
    await expect(page.getByRole("button", { name: "Oldest" })).toBePressed();
    await expect(page.getByRole("heading", { name: "February 2026" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "No date" })).toBeVisible();
    await expect(headings.first()).toHaveText(name(22));
    await expect(headings.last()).toHaveText(name(23));
    await page.getByRole("button", { name: "Newest" }).click();
    await expect(headings.first()).toHaveText(name(0));
    await expect(headings.last()).toHaveText(name(23));
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "IC date" }).click();
    await expect(headings.first()).toHaveText(name(25));
    await expect(headings.last()).toHaveText(name(2));
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Best match" }).click();
    await expect(page.getByRole("group", { name: "Sort order" })).toHaveCount(0);
    await expect(grouping).toHaveValue("None");
    await expect(headings.first()).toHaveText(name(0));
  },
);

test("the search page shows an editable search bar in place of its app bar title", async ({
  searchPage,
  navigationBar,
  appBar,
  page,
}) => {
  await searchPage.goto();
  await page.waitForLoadState("networkidle");
  await expect(searchPage.search).toBeVisible();
  await expect(appBar.title).toHaveCount(0);
  await expect(searchPage.prompt).toBeVisible();

  const unmatchedQuery = `Missing keyset ${crypto.randomUUID()}`;
  await searchPage.search.fill(unmatchedQuery);
  await expect(searchPage.search).toHaveValue(unmatchedQuery);
  await expect(searchPage.noResults).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(searchPage.clear).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Sort", exact: true })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(appBar.updates).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(appBar.accountButton).toBeFocused();

  await navigationBar.getLink("Statistics").click();
  await expect(appBar.title).toHaveText("Statistics");
  await expect(searchPage.search).toHaveCount(0);
});

test(
  "an unmatched query shows the no-results state until it is cleared",
  { tag: "@cross-browser" },
  async ({ searchPage, page }) => {
    const unmatchedQuery = `Missing keyset ${crypto.randomUUID()}`;
    await page.goto(`/search?query=${encodeURIComponent(unmatchedQuery)}`);
    await page.waitForLoadState("networkidle");
    await expect(searchPage.search).toHaveValue(unmatchedQuery);
    await expect(searchPage.noResults).toBeVisible();
    await expect(page.getByText("Try a different search.")).toBeVisible();

    await searchPage.search.fill("   ");
    await expect(searchPage.prompt).toBeVisible();
    await searchPage.search.fill(`${unmatchedQuery} again`);
    await expect(searchPage.noResults).toBeVisible();
    await searchPage.clear.click();
    await expect(searchPage.prompt).toBeVisible();
  },
);

catalogueTest(
  "renders only the top 24 ranked cards and preloads their palette stylesheets",
  async ({ searchPage, supabaseAdmin: admin, testStack, page }) => {
    const suffix = crypto.randomUUID();
    const profile = `Card results ${suffix}`;
    const designer = `Card designer ${suffix}`;
    const keysets = Array.from({ length: 26 }, (_, index) => ({
      id: `card-result-${suffix}-${index}`,
      profile,
      colorway: `Match ${String(index + 1).padStart(2, "0")}`,
      ic_date: "2026-01-01",
      thumbnail: "",
      details: "",
      seed_color: index < 24 ? "#6750a4" : "#ff0000",
      designers: index === 0 ? [designer] : testDesigners,
    }));
    testStack.defer(async () => {
      await admin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await admin.from("designers").delete().eq("username", designer).throwOnError();
    });
    testStack.defer(async () => {
      await admin
        .from("keysets")
        .delete()
        .in(
          "id",
          keysets.map(({ id }) => id),
        )
        .throwOnError();
    });
    await admin.from("profiles").insert({ name: profile }).throwOnError();
    await admin.from("designers").insert({ username: designer }).throwOnError();
    await seedKeysets(keysets);

    const response = await page.goto(`/search?query=${encodeURIComponent(profile)}`);
    if (!response) throw new Error("Search document response unavailable.");
    const html = await response.text();
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head.match(/href="\/palettes\/v4\/tonal\/6750a4\.css"/g)).toHaveLength(1);
    expect(head).not.toContain('href="/palettes/v4/tonal/ff0000.css"');
    // Cards render no harmonised colours, so they don't load the larger stylesheet.
    expect(head).not.toContain("/harmonized-colors/");
    const results = page.getByRole("region", { name: "Search results", exact: true });
    await expect(results.getByRole("article")).toHaveCount(24);
    const expectedNames = keysets.slice(0, 24).map(({ colorway }) => `${profile} ${colorway}`);
    await expect(results.getByRole("heading", { level: 2 })).toHaveText(expectedNames);
    await expect(results.getByText(designer, { exact: true })).toBeVisible();
    await expect(results.getByRole("status").locator(".text-pulse__content")).toHaveText(
      "Top 24 matches",
    );

    const lastName = `${profile} Match 26`;
    await searchPage.search.fill(lastName);
    await expect(results.getByRole("article")).toHaveCount(1);
    await expect(results.getByRole("heading", { level: 2 })).toHaveText(lastName);
    await searchPage.clear.click();
    await expect(searchPage.prompt).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(0);
  },
);

catalogueTest(
  "sets added or updated most recently are shown before searching",
  async ({ searchPage, supabaseAdmin, testStack, page }) => {
    const suffix = crypto.randomUUID();
    const profile = `Recent ${suffix}`;
    // Dates in the future keep these sets ahead of any that other tests add.
    const added = Array.from({ length: 10 }, (_, index) => {
      const day = String(index + 1).padStart(2, "0");
      return {
        colorway: `Added ${day}`,
        created_at: `2099-02-${day}T12:00:00Z`,
        updated_at: "2099-03-02T12:00:00Z",
      };
    });
    const updated = { created_at: "2020-01-01T12:00:00Z", updated_at: "2099-03-01T12:00:00Z" };
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().eq("profile", profile).throwOnError();
    });
    await seedKeysets(
      [...added, { colorway: "Updated", ...updated }].map((keyset) => ({
        ...keyset,
        id: `recent-${suffix}-${keyset.colorway}`,
        profile,
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      })),
    );
    const addedSection = searchPage.getRecentSection("created_at");
    const updatedSection = searchPage.getRecentSection("updated_at");
    const addedName = `${profile} Added 10`;
    const oldestName = `${profile} Added 01`;
    const updatedName = `${profile} Updated`;
    const nameTransitions: Array<{ from: number; to: number }> = [];
    page.on("console", (message) => {
      const [, transition] = message.text().split("recent-name:");
      if (transition) nameTransitions.push(JSON.parse(transition));
    });
    await page.addInitScript(
      (group) => {
        // oxlint-disable-next-line typescript/unbound-method
        document.startViewTransition = new Proxy(document.startViewTransition, {
          apply(target, receiver: Document, args) {
            const transition: ViewTransition = Reflect.apply(target, receiver, args);
            void transition.ready.then(() => {
              for (const { effect } of document.getAnimations()) {
                if (!(effect instanceof KeyframeEffect) || effect.pseudoElement !== group) continue;
                const [from, to] = [effect.getKeyframes().at(0), effect.getKeyframes().at(-1)].map(
                  (frame) => new DOMMatrix(String(frame?.transform)).m41,
                );
                console.debug(`recent-name:${JSON.stringify({ from, to })}`);
              }
            });
            return transition;
          },
        });
      },
      `::view-transition-group(${keysetTransitionName(`recent-${suffix}-Added 01`)}-name)`,
    );

    await searchPage.goto();
    await expect(addedSection.links.and(page.getByLabel(addedName))).toBeVisible();
    await expect(addedSection.root).toContainText(cardCopy.added("10 Feb 2099"));
    await expect(updatedSection.links.and(page.getByLabel(updatedName))).toBeVisible();
    await expect(updatedSection.root).toContainText(cardCopy.updated("1 Mar 2099"));
    // The added sets were also updated last, but aren't repeated.
    await expect(updatedSection.links.and(page.getByLabel(addedName))).toHaveCount(0);

    // The last card needs scrolling to, so returning has to restore the carousel's position first.
    await addedSection.links.and(page.getByLabel(oldestName)).click();
    await expect(page.getByRole("heading", { name: oldestName, level: 1 })).toBeVisible();
    await expect.poll(() => nameTransitions.length).toBe(1);
    await page.goBack();
    await expect.poll(() => nameTransitions.length).toBe(2);
    const returnedName = await addedSection.root
      .getByText(oldestName, { exact: true })
      .boundingBox();
    if (!returnedName) throw new Error("Returned card name unavailable.");
    expect(nameTransitions[1]?.to).toBeCloseTo(returnedName.x, 0);

    await updatedSection.links.and(page.getByLabel(updatedName)).click();
    await expect(page.getByRole("heading", { name: updatedName, level: 1 })).toBeVisible();
    await page.goBack();
    await updatedSection.showAll.click();
    await expect(page).toHaveURL("/archive?sortBy=updated_at");
    await expect(page.getByRole("heading", { name: addedName })).toBeVisible();
  },
);

authenticatedTest(
  "hiding a set opened from the recent keysets removes it from them",
  async ({ searchPage, keysetDetailPages, page, supabaseAdmin, testStack }) => {
    const suffix = crypto.randomUUID();
    const keyset = {
      id: `recent-hidden-${suffix}`,
      profile: `Recent hidden ${suffix}`,
      non_default_material: null,
      colorway: "Peach",
      revision: null,
    };
    testStack.defer(async () => {
      await supabaseAdmin.from("profiles").delete().eq("name", keyset.profile).throwOnError();
    });
    testStack.defer(async () => {
      await supabaseAdmin.from("keysets").delete().eq("id", keyset.id).throwOnError();
    });
    await seedKeysets([
      {
        ...keyset,
        // Recently updated rather than added, so it doesn't displace the sets of other tests.
        created_at: "2020-01-01T12:00:00Z",
        updated_at: "2099-01-01T12:00:00Z",
        ic_date: "2020-01-01",
        thumbnail: "",
        details: "",
        designers: testDesigners,
      },
    ]);
    const link = searchPage.getResultLink(keyset);
    const detail = keysetDetailPages.getKeyset(keyset);

    await searchPage.goto();
    await link.click();
    await expect(detail.heading).toBeVisible();
    await expect(detail.hiddenToggle).toHaveAttribute("aria-pressed", "false");
    // Refetched once the change has been saved and any failure reported.
    const refetched = page.waitForResponse(
      (response) =>
        response.request().method() === "GET" && response.url().includes("/rest/v1/user_keysets?"),
    );
    await detail.hiddenToggle.click();
    await refetched;
    await expect(detail.hiddenToggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(actionsCopy.savedSets.saveError)).toHaveCount(0);

    await page.goBack();
    await expect(searchPage.prompt).toBeVisible();
    await expect(link).toHaveCount(0);
  },
);

test("the search URL updates after typing settles", async ({ searchPage, page }) => {
  await page.goto("/search?query=Peach");
  await page.waitForLoadState("networkidle");
  await page.clock.pauseAt(new Date());

  await searchPage.search.fill("Cherry");
  await page.clock.fastForward(200);
  await searchPage.search.fill("Plum");
  await expect(searchPage.search).toHaveValue("Plum");
  await page.clock.fastForward(299);
  await expect(page).toHaveURL("/search?query=Peach");
  await page.clock.fastForward(1);
  await expect(page).toHaveURL("/search?query=Plum");
});

test("browser back restores the search without saving an abandoned draft", async ({
  searchPage,
  page,
}) => {
  await page.goto("/search?query=Peach");
  await page.waitForLoadState("networkidle");
  await expect(searchPage.search).toHaveValue("Peach");
  await page.clock.pauseAt(new Date());
  // Editing the search replaces the current entry, so create a second same-page entry.
  await page.evaluate(() => history.pushState(null, "", "/search?query=Cherry"));
  await expect(searchPage.search).toHaveValue("Cherry");

  await searchPage.search.fill("Unfinished");
  await page.goBack();
  await expect(searchPage.search).toHaveValue("Peach");
  await page.clock.fastForward(2001);
  await expect(page).toHaveURL("/search?query=Peach");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("keycaplendar.search-history")))
    .toBeNull();
});

test("returning to a search restores it after an edit was undone", async ({ searchPage, page }) => {
  await page.goto("/search?query=Peach");
  await page.waitForLoadState("networkidle");
  await page.clock.pauseAt(new Date());

  // The settled draft matches the URL, so writing it changes nothing.
  await searchPage.search.fill("Peaches");
  await searchPage.search.fill("Peach");
  await page.clock.fastForward(300);

  await page.evaluate(() => history.pushState(null, "", "/search"));
  await expect(searchPage.search).toHaveValue("");
  await page.goBack();
  await expect(page).toHaveURL("/search?query=Peach");
  await expect(searchPage.search).toHaveValue("Peach");
});
