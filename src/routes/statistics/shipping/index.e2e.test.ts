import * as crypto from "node:crypto";

import { createTest, expect, seedKeysets, supabaseFixtures, testDesigners } from "#e2e/fixtures";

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
