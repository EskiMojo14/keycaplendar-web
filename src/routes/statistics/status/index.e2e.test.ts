import * as crypto from "node:crypto";

import * as rootCopy from "#/routes/-copy";
import { StatisticsPage } from "#/routes/statistics/route.e2e.model";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { createTest, expect, seedKeysets, supabaseFixtures, testDesigners } from "#e2e/fixtures";

import { StatusStatisticsPage } from "./index.e2e.model";

const test = createTest({
  navigationBar: NavigationBar,
  statisticsPage: StatisticsPage,
  statusPage: StatusStatisticsPage,
}).extend(supabaseFixtures);

/** An ISO date `days` days before today, in UTC. */
function daysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
}

test("status statistics count the filtered sets within the chosen years", async ({
  page,
  statusPage,
  supabaseAdmin,
  testStack,
}) => {
  const profile = `Statistics ${crypto.randomUUID()}`;
  const ids = ["interest", "closed", "old"].map((name) => `stats-${name}-${crypto.randomUUID()}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  const [interest, closed, old] = ids;
  const base = { profile, thumbnail: "", details: "", designers: testDesigners };
  await seedKeysets([
    { ...base, id: interest!, colorway: "Interest", ic_date: daysAgo(30) },
    {
      ...base,
      id: closed!,
      colorway: "Closed",
      ic_date: daysAgo(200),
      gb_launch: daysAgo(120),
      gb_end: daysAgo(100),
    },
    // Launched years before the others, so narrowing the years leaves it out.
    {
      ...base,
      id: old!,
      colorway: "Old",
      ic_date: daysAgo(3000),
      gb_launch: daysAgo(2900),
      gb_end: daysAgo(2880),
    },
  ]);

  await statusPage.gotoFiltered({ profiles: [profile] });
  await expect(statusPage.getStatusCount("ic")).toHaveText("1");
  await expect(statusPage.getStatusCount("closed")).toHaveText("2");
  await expect(statusPage.getGroupTotal("profile", profile)).toHaveText("3");

  const firstYear = Number(daysAgo(120).slice(0, 4));
  await statusPage.openFilters();
  await statusPage.filterSheet.startFrom(firstYear);
  await expect(page).toHaveURL(new RegExp(`from=${firstYear}`));
  await expect(statusPage.getStatusCount("closed")).toHaveText("1");
  await expect(statusPage.getGroupTotal("profile", profile)).toHaveText("2");
});

test("status statistics explain when no sets match", async ({ statusPage }) => {
  await statusPage.gotoFiltered({ profiles: [`Missing ${crypto.randomUUID()}`] });
  await expect(statusPage.empty).toBeVisible();
});

test("status breakdowns list every group of a large catalogue", async ({
  statusPage,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Statistics ${suffix}`;
  const id = `stats-groups-${suffix}`;
  // One more than the Data API returns for a request.
  const designers = Array.from({ length: 1001 }, (_, index) => `${index} ${suffix}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    await supabaseAdmin.from("designers").delete().like("username", `% ${suffix}`).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().eq("id", id).throwOnError();
  });
  await seedKeysets([
    {
      id,
      profile,
      colorway: "Example",
      ic_date: daysAgo(30),
      thumbnail: "",
      details: "",
      designers,
    },
  ]);

  await statusPage.gotoFiltered({ profiles: [profile], groupBy: "designer" });
  await expect(statusPage.getGroupRange(1, 10, 1001)).toBeVisible();
});

test("status breakdowns list only the chosen designers", async ({
  statusPage,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Statistics ${suffix}`;
  const id = `stats-designers-${suffix}`;
  const chosen = `Chosen ${suffix}`;
  const partner = `Partner ${suffix}`;
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
    await supabaseAdmin.from("designers").delete().like("username", `% ${suffix}`).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().eq("id", id).throwOnError();
  });
  await seedKeysets([
    {
      id,
      profile,
      colorway: "Example",
      ic_date: daysAgo(30),
      thumbnail: "",
      details: "",
      designers: [chosen, partner],
    },
  ]);

  await statusPage.gotoFiltered({ designers: [chosen], groupBy: "designer" });
  await expect(statusPage.getGroupTotal("designer", chosen)).toHaveText("1");
  await expect(statusPage.getGroupTotal("designer", partner)).toHaveCount(0);
});

test("filter changes made while statistics load all apply", async ({
  page,
  statusPage,
  supabaseAdmin,
  testStack,
}) => {
  const suffix = crypto.randomUUID();
  const profiles = ["First", "Second", "Third"].map((name) => `${name} ${suffix}`);
  const [first, second, third] = profiles;
  const ids = profiles.map((_, index) => `stats-quick-${index}-${suffix}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().in("name", profiles).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await seedKeysets(
    profiles.map((profile, index) => ({
      id: ids[index]!,
      profile,
      colorway: "Example",
      ic_date: daysAgo(30),
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  await statusPage.gotoFiltered({ profiles });
  await expect(statusPage.getStatusCount("ic")).toHaveText("3");
  await statusPage.openFilters();

  const requestStarted = Promise.withResolvers<void>();
  const response = Promise.withResolvers<void>();
  testStack.defer(() => response.resolve());
  await page.route("**/rest/v1/rpc/statistics_status*", async (route) => {
    requestStarted.resolve();
    await response.promise;
    await route.continue();
  });
  await statusPage.filterSheet.profiles.choose(first!);
  await requestStarted.promise;
  await statusPage.filterSheet.profiles.choose(second!);
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("profiles") === JSON.stringify([third]),
  );
  response.resolve();
  // The open list hides the rest of the page from assistive technology.
  await statusPage.filterSheet.profiles.combobox.press("Escape");
  await expect(statusPage.getStatusCount("ic")).toHaveText("1");
  await expect(statusPage.getGroupTotal("profile", third!)).toHaveText("1");
});

test("the filter sheet stays open between statistics views", async ({
  page,
  statisticsPage,
  statusPage,
}) => {
  await statusPage.goto();
  await statusPage.openFilters();
  await statisticsPage.getTab("vendors").click();
  await expect(page).toHaveURL("/statistics/vendors");
  await statisticsPage.getTab("status").click();
  await expect(page).toHaveURL(statusPage.url);
  await expect(statusPage.filterSheet.root).toBeVisible();
});

test("the filter sheet stays until the next page is ready", async ({
  navigationBar,
  page,
  statisticsPage,
  statusPage,
  testStack,
}) => {
  await page.goto(`/search?query=${crypto.randomUUID()}`);
  await navigationBar.getLink(rootCopy.navigation.statistics).click();
  await statisticsPage.getTab("status").click();
  await expect(page).toHaveURL(statusPage.url);
  // Forget the search results, so going back has to load them again.
  await page.reload();
  await statusPage.openFilters();

  const requestStarted = Promise.withResolvers<void>();
  const response = Promise.withResolvers<void>();
  testStack.defer(() => response.resolve());
  await page.route("**/rest/v1/rpc/keyset_results*", async (route) => {
    requestStarted.resolve();
    await response.promise;
    await route.continue();
  });
  // Past the summary, which opened before Status.
  await page.evaluate(() => history.go(-2));
  await requestStarted.promise;
  await expect(statusPage.filterSheet.root).toBeVisible();
  response.resolve();
  await expect(statusPage.filterSheet.root).toHaveCount(0);
});
