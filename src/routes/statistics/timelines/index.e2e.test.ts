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

  await timelinesPage.getCategory("ic").click();
  await expect(page).toHaveURL(/timeline=ic/);
  await expect(timelinesPage.getMonthsTotal("ic")).toHaveText("4 sets");
  await timelinesPage.showBreakdownTable("profile");
  await expect(timelinesPage.getMonthSets("ic", "profile", "January 2023", profile)).toHaveText(
    "2",
  );
});
