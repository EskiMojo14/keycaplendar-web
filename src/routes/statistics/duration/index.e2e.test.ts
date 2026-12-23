import * as crypto from "node:crypto";

import { createTest, expect, seedKeysets, supabaseFixtures, testDesigners } from "#e2e/fixtures";

import { DurationStatisticsPage } from "./index.e2e.model";

const test = createTest({ durationPage: DurationStatisticsPage }).extend(supabaseFixtures);

test("duration measures the filtered sets' GB lengths and time from IC to GB", async ({
  page,
  supabaseAdmin,
  testStack,
  durationPage,
}) => {
  const profile = `Duration ${crypto.randomUUID()}`;
  const ids = ["march", "april", "june", "open"].map(
    (name) => `duration-${name}-${crypto.randomUUID()}`,
  );
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  const [march, april, june, open] = ids;
  const base = { profile, thumbnail: "", details: "", designers: testDesigners };
  await seedKeysets([
    {
      ...base,
      id: march!,
      colorway: "March",
      ic_date: "2023-01-10",
      gb_launch: "2023-03-01",
      gb_end: "2023-03-29",
    },
    {
      ...base,
      id: april!,
      colorway: "April",
      ic_date: "2023-02-14",
      gb_launch: "2023-04-03",
      gb_end: "2023-05-03",
    },
    {
      ...base,
      id: june!,
      colorway: "June",
      ic_date: "2022-12-01",
      gb_launch: "2023-06-01",
      gb_end: "2023-06-29",
    },
    // No end date, so its GB length can't be measured, but its time from IC to GB can.
    { ...base, id: open!, colorway: "Open", ic_date: "2023-01-05", gb_launch: "2023-07-03" },
  ]);

  await durationPage.gotoFiltered({ profiles: [profile] });
  await expect(durationPage.getSummaryTotal("gb")).toHaveText("3 sets");
  await expect(durationPage.getFigure("median")).toHaveText("28 days");
  await expect(durationPage.getFigure("range")).toHaveText("28–30 days");

  await durationPage.chooseMeasure("ic");
  await expect(page).toHaveURL(/duration=ic/);
  await expect(durationPage.getSummaryTotal("ic")).toHaveText("4 sets");
  await expect(durationPage.getFigure("median")).toHaveText("4 months");
  await expect(durationPage.getFigure("range")).toHaveText("2–6 months");
});

test("filter changes made while duration statistics load all apply", async ({
  page,
  supabaseAdmin,
  testStack,
  durationPage,
}) => {
  const suffix = crypto.randomUUID();
  const profiles = ["First", "Second", "Third"].map((name) => `${name} ${suffix}`);
  const [first, second, third] = profiles;
  const ids = profiles.map((_, index) => `duration-quick-${index}-${suffix}`);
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
      gb_launch: "2023-03-01",
      gb_end: "2023-03-29",
      thumbnail: "",
      details: "",
      designers: testDesigners,
    })),
  );
  await durationPage.gotoFiltered({ profiles });
  await expect(durationPage.getSummaryTotal("gb")).toHaveText("3 sets");
  await durationPage.openFilters();

  const requestStarted = Promise.withResolvers<void>();
  const response = Promise.withResolvers<void>();
  testStack.defer(() => response.resolve());
  await page.route("**/rest/v1/rpc/statistics_durations*", async (route) => {
    requestStarted.resolve();
    await response.promise;
    await route.continue();
  });
  await durationPage.filterSheet.profiles.choose(first!);
  await requestStarted.promise;
  await durationPage.filterSheet.profiles.choose(second!);
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("profiles") === JSON.stringify([third]),
  );
  response.resolve();
  // The open list hides the rest of the page from assistive technology.
  await durationPage.filterSheet.profiles.combobox.press("Escape");
  await expect(durationPage.getSummaryTotal("gb")).toHaveText("1 set");
});
