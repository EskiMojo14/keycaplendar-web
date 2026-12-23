import * as crypto from "node:crypto";

import {
  createTest,
  expect,
  seedKeysets,
  seedOwnKeyset,
  supabaseFixtures,
  testDesigners,
} from "#e2e/fixtures";

import { ShippingStatisticsPage } from "./index.e2e.model";

const test = createTest({ shippingPage: ShippingStatisticsPage }).extend(supabaseFixtures);

test("shipping counts the filtered sets shipped, their time to ship, and their delays", async ({
  page,
  supabaseAdmin,
  testStack,
  shippingPage,
}) => {
  const profile = `Shipping ${crypto.randomUUID()}`;
  const ids = ["early", "late", "waiting"].map((name) => `shipping-${name}-${crypto.randomUUID()}`);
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
  await seedKeysets([
    { ...base, id: early!, colorway: "Early", gb_launch: "2023-03-01", gb_end: "2023-03-29" },
    { ...base, id: late!, colorway: "Late", gb_launch: "2023-02-15", gb_end: "2023-03-15" },
    { ...base, id: waiting!, colorway: "Waiting", gb_launch: "2023-04-01", gb_end: "2023-04-10" },
  ]);
  const month = "month" as const;
  // Shipped 6 months after its GB, 2 months later than first planned.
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
  // Shipped 8 months after its GB, with no original ETA.
  await supabaseAdmin
    .from("keysets")
    .update({ shipped: true, ship_date: "2023-11-01", ship_date_precision: month })
    .eq("id", late!)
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

  await shippingPage.gotoFiltered({ profiles: [profile] });
  await expect(shippingPage.monthsSummary).toHaveText("3 sets, 67% shipped");
  await expect(shippingPage.getSummaryTotal("ship")).toHaveText("2 sets");
  await expect(shippingPage.getFigure("median")).toHaveText("7 months");
  await expect(shippingPage.getFigure("range")).toHaveText("6–8 months");

  await shippingPage.chooseShippingMeasure("delay");
  await expect(page).toHaveURL(/shipping=delay/);
  await expect(shippingPage.getSummaryTotal("delay")).toHaveText("2 sets");
  await expect(shippingPage.getFigure("median")).toHaveText("2.5 months");
  await expect(shippingPage.getFigure("range")).toHaveText("2–3 months");
});

test("shipping explains when every matching set was cancelled", async ({
  supabaseAdmin,
  testStack,
  shippingPage,
}) => {
  const keyset = await seedOwnKeyset({
    admin: supabaseAdmin,
    testStack,
    icDate: "2022-12-01",
    gbLaunch: "2023-03-01",
  });
  await supabaseAdmin
    .from("keysets")
    .update({ status_override: "canceled" })
    .eq("id", keyset.id)
    .throwOnError();

  await shippingPage.gotoFiltered({ profiles: [keyset.profile] });
  await expect(shippingPage.allCancelledHeading).toBeVisible();
});

test("filter changes made while shipping statistics load all apply", async ({
  page,
  supabaseAdmin,
  testStack,
  shippingPage,
}) => {
  const suffix = crypto.randomUUID();
  const profiles = ["First", "Second", "Third"].map((name) => `${name} ${suffix}`);
  const [first, second, third] = profiles;
  const ids = profiles.map((_, index) => `shipping-quick-${index}-${suffix}`);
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
  await shippingPage.gotoFiltered({ profiles });
  await expect(shippingPage.monthsSummary).toHaveText("3 sets, 0% shipped");
  await shippingPage.openFilters();

  const requestStarted = Promise.withResolvers<void>();
  const response = Promise.withResolvers<void>();
  testStack.defer(() => response.resolve());
  await page.route("**/rest/v1/rpc/statistics_shipped*", async (route) => {
    requestStarted.resolve();
    await response.promise;
    await route.continue();
  });
  await shippingPage.filterSheet.profiles.choose(first!);
  await requestStarted.promise;
  await shippingPage.filterSheet.profiles.choose(second!);
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("profiles") === JSON.stringify([third]),
  );
  response.resolve();
  // The open list hides the rest of the page from assistive technology.
  await shippingPage.filterSheet.profiles.combobox.press("Escape");
  await expect(shippingPage.monthsSummary).toHaveText("1 set, 0% shipped");
});
