import * as crypto from "node:crypto";

import * as copy from "#/routes/statistics/-copy";
import { createTest, expect, seedKeysets, supabaseFixtures, testDesigners } from "#e2e/fixtures";

import { SummaryStatisticsPage } from "./index.e2e.model";

const test = createTest({ summaryPage: SummaryStatisticsPage }).extend(supabaseFixtures);

test("the summary totals the filtered sets and links to each view with the filters", async ({
  page,
  supabaseAdmin,
  testStack,
  summaryPage,
}) => {
  const profile = `Summary ${crypto.randomUUID()}`;
  const ids = ["early", "late", "waiting"].map((name) => `summary-${name}-${crypto.randomUUID()}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  const [early, late, waiting] = ids;
  const base = {
    profile,
    thumbnail: "",
    details: "",
    designers: testDesigners,
    ic_date: "2022-12-01",
  };
  // GBs of 28, 28 and 9 days.
  await seedKeysets([
    { ...base, id: early!, colorway: "Early", gb_launch: "2023-03-01", gb_end: "2023-03-29" },
    { ...base, id: late!, colorway: "Late", gb_launch: "2023-02-15", gb_end: "2023-03-15" },
    { ...base, id: waiting!, colorway: "Waiting", gb_launch: "2023-04-01", gb_end: "2023-04-10" },
  ]);
  const month = "month" as const;
  // Shipped 2 months later than first planned.
  await supabaseAdmin
    .from("keysets")
    .update({
      shipped: true,
      ship_date: "2023-09-01",
      ship_date_precision: month,
      original_eta: "2023-07-01",
      original_eta_precision: month,
    })
    .eq("id", early!)
    .throwOnError();
  // Not shipped, and now expected 3 months later than first planned.
  await supabaseAdmin
    .from("keysets")
    .update({
      eta: "2024-01-01",
      eta_precision: month,
      original_eta: "2023-10-01",
      original_eta_precision: month,
    })
    .eq("id", waiting!)
    .throwOnError();

  await summaryPage.gotoFiltered({ profiles: [profile] });
  await expect(summaryPage.getFigureValues("sets")).toHaveText(["3"]);
  await expect(summaryPage.getFigureValues("live")).toHaveText(["0"]);
  await expect(summaryPage.getFigureValues("shipped")).toHaveText([
    "33%",
    "Of 3 sets with a GB end",
  ]);
  await expect(summaryPage.getFigureValues("gbLength")).toHaveText(["28 days", "From 3 sets"]);
  await expect(summaryPage.getFigureValues("delay")).toHaveText(["2.5 months", "From 2 sets"]);

  await summaryPage.getMoreLink("shipping").click();
  await expect(page).toHaveURL(/\/statistics\/shipping\?/);
  expect(new URL(page.url()).searchParams.get("profiles")).toBe(JSON.stringify([profile]));
});

test("the summary can leave out Cherry profiles, a named one, a material, or a manufacturer", async ({
  page,
  supabaseAdmin,
  testStack,
  summaryPage,
}) => {
  const suffix = crypto.randomUUID();
  const designer = `Summary exclusion ${suffix}`;
  const cherry = `Cherry ${suffix}`;
  const other = `Other ${suffix}`;
  const profiles = [cherry, other, other];
  const ids = profiles.map((_, index) => `summary-exclusion-${suffix}-${index}`);
  testStack.defer(async () => {
    await supabaseAdmin.from("designers").delete().eq("username", designer).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().in("name", profiles).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin
    .from("profiles")
    .insert([
      { name: cherry, cherry: true },
      { name: other, cherry: false },
    ])
    .throwOnError();
  await seedKeysets(
    profiles.map((profile, index) => ({
      id: ids[index]!,
      profile,
      colorway: `Example ${index}`,
      ic_date: "2022-12-01",
      thumbnail: "",
      details: "",
      designers: [designer],
      material: profile === cherry ? "PBT" : "ABS",
      manufacturer: profile === cherry ? "GMK" : null,
    })),
  );

  await summaryPage.gotoFiltered({ designers: [designer] });
  await expect(summaryPage.getFigureValues("sets")).toHaveText(["3"]);

  await summaryPage.openFilters();
  await summaryPage.filterSheet.excludeProfiles.click();
  await summaryPage.filterSheet.anyCherry.click();
  await expect(page).toHaveURL(({ searchParams }) => searchParams.get("cherry") === "false");
  await expect(summaryPage.getFigureValues("sets")).toHaveText(["2"]);

  await summaryPage.gotoFiltered({
    designers: [designer],
    profiles: [other],
    excludeProfiles: true,
  });
  await expect(summaryPage.getFigureValues("sets")).toHaveText(["1"]);

  await summaryPage.gotoFiltered({ designers: [designer], materials: ["PBT"] });
  await expect(summaryPage.getFigureValues("sets")).toHaveText(["1"]);
  await summaryPage.openFilters();
  await summaryPage.filterSheet.excludeMaterials.click();
  await expect(page).toHaveURL(
    ({ searchParams }) => searchParams.get("excludeMaterials") === "true",
  );
  await expect(summaryPage.getFigureValues("sets")).toHaveText(["2"]);

  // The other sets have no known manufacturer, so excluding one keeps them.
  await summaryPage.gotoFiltered({ designers: [designer], manufacturers: ["GMK"] });
  await expect(summaryPage.getFigureValues("sets")).toHaveText(["1"]);
  await summaryPage.openFilters();
  await summaryPage.filterSheet.excludeManufacturers.click();
  await expect(page).toHaveURL(
    ({ searchParams }) => searchParams.get("excludeManufacturers") === "true",
  );
  await expect(summaryPage.getFigureValues("sets")).toHaveText(["2"]);
});

test("the summary neither counts nor resets a grouping it doesn't offer", async ({
  page,
  summaryPage,
}) => {
  await summaryPage.gotoFiltered({ groupBy: "vendor", cherry: true });
  await expect(summaryPage.filtersButton).toHaveAccessibleDescription(copy.filters.modified);
  await summaryPage.openFilters();
  await summaryPage.filterSheet.reset.click();
  await expect(page).toHaveURL(
    ({ searchParams }) => !searchParams.has("cherry") && searchParams.get("groupBy") === "vendor",
  );
  await expect(summaryPage.filterSheet.reset).toBeDisabled();
  await expect(summaryPage.filtersButton).not.toHaveAccessibleDescription(copy.filters.modified);
});
