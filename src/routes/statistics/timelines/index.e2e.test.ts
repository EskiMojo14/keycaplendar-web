import * as crypto from "node:crypto";

import { createTest, expect, seedKeysets, supabaseFixtures, testDesigners } from "#e2e/fixtures";

import { TimelineStatisticsPage } from "./index.e2e.model";

const test = createTest({ timelinesPage: TimelineStatisticsPage }).extend(supabaseFixtures);

test("timelines count the filtered sets in the month they launched", async ({
  page,
  supabaseAdmin,
  testStack,
  timelinesPage,
}) => {
  const profile = `Timelines ${crypto.randomUUID()}`;
  const ids = ["early", "late", "may", "interest"].map(
    (name) => `timelines-${name}-${crypto.randomUUID()}`,
  );
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  const [early, late, may, interest] = ids;
  const base = { profile, thumbnail: "", details: "", designers: testDesigners };
  await seedKeysets([
    { ...base, id: early!, colorway: "Early", ic_date: "2023-01-10", gb_launch: "2023-03-06" },
    { ...base, id: late!, colorway: "Late", ic_date: "2023-01-20", gb_launch: "2023-03-27" },
    { ...base, id: may!, colorway: "May", ic_date: "2023-02-14", gb_launch: "2023-05-02" },
    // Still an interest check, so only the interest check timeline counts it.
    { ...base, id: interest!, colorway: "Interest", ic_date: "2023-04-03" },
  ]);

  await timelinesPage.gotoFiltered({ profiles: [profile] });
  await expect(timelinesPage.getMonthsTotal("gb")).toHaveText("3 sets");
  // The table opens on the month with the most launches.
  await timelinesPage.showBreakdownTable("profile");
  await expect(timelinesPage.getMonthSets("gb", "profile", "March 2023", profile)).toHaveText("2");

  await timelinesPage.chooseTimeline("ic");
  await expect(page).toHaveURL(/timeline=ic/);
  await expect(timelinesPage.getMonthsTotal("ic")).toHaveText("4 sets");
  await timelinesPage.showBreakdownTable("profile");
  await expect(timelinesPage.getMonthSets("ic", "profile", "January 2023", profile)).toHaveText(
    "2",
  );
});

test("filter changes made while timelines load all apply", async ({
  page,
  supabaseAdmin,
  testStack,
  timelinesPage,
}) => {
  const suffix = crypto.randomUUID();
  const profiles = ["First", "Second", "Third"].map((name) => `${name} ${suffix}`);
  const [first, second, third] = profiles;
  const ids = profiles.map((_, index) => `timelines-quick-${index}-${suffix}`);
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
      ic_date: "2023-01-10",
      gb_launch: "2023-03-06",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  await timelinesPage.gotoFiltered({ profiles });
  await expect(timelinesPage.getMonthsTotal("gb")).toHaveText("3 sets");
  await timelinesPage.openFilters();

  const requestStarted = Promise.withResolvers<void>();
  const response = Promise.withResolvers<void>();
  testStack.defer(() => response.resolve());
  await page.route("**/rest/v1/rpc/statistics_timeline*", async (route) => {
    requestStarted.resolve();
    await response.promise;
    await route.continue();
  });
  await timelinesPage.filterSheet.profiles.choose(first!);
  await requestStarted.promise;
  await timelinesPage.filterSheet.profiles.choose(second!);
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("profiles") === JSON.stringify([third]),
  );
  response.resolve();
  // The open list hides the rest of the page from assistive technology.
  await timelinesPage.filterSheet.profiles.combobox.press("Escape");
  await expect(timelinesPage.getMonthsTotal("gb")).toHaveText("1 set");
});
