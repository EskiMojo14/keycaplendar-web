import * as crypto from "node:crypto";

import {
  createTest,
  expect,
  seedKeysets,
  seedListings,
  supabaseFixtures,
  testDesigners,
} from "#e2e/fixtures";

import { VendorStatisticsPage } from "./index.e2e.model";

const test = createTest({ vendorPage: VendorStatisticsPage }).extend(supabaseFixtures);

test("vendors counts the filtered sets' vendors and listing regions", async ({
  supabaseAdmin,
  testStack,
  vendorPage,
}) => {
  const suffix = crypto.randomUUID();
  const profile = `Vendors ${suffix}`;
  const [north, south] = [`North ${suffix}`, `South ${suffix}`];
  const [first, second] = [`First ${suffix}`, `Second ${suffix}`];
  const ids = ["one", "two"].map((name) => `vendors-${name}-${suffix}`);
  const [one, two] = ids;
  testStack.defer(async () => {
    await supabaseAdmin.from("vendors").delete().in("name", [first, second]).throwOnError();
    await supabaseAdmin.from("regions").delete().in("name", [north, south]).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("profiles").delete().eq("name", profile).throwOnError();
  });
  testStack.defer(async () => {
    await supabaseAdmin.from("keysets").delete().in("id", ids).throwOnError();
  });
  await supabaseAdmin.from("profiles").insert({ name: profile }).throwOnError();
  await supabaseAdmin
    .from("vendors")
    .insert([{ name: first }, { name: second }])
    .throwOnError();
  const base = {
    profile,
    thumbnail: "",
    details: "",
    designers: testDesigners,
    ic_date: "2023-01-10",
    gb_launch: "2023-03-01",
    gb_end: "2023-03-29",
  };
  await seedKeysets([
    { ...base, id: one!, colorway: "One" },
    { ...base, id: two!, colorway: "Two" },
  ]);
  await seedListings(supabaseAdmin, [
    { keyset_id: one!, vendor_name: first, regions: [north] },
    { keyset_id: one!, vendor_name: second, regions: [north, south] },
    { keyset_id: two!, vendor_name: first, regions: [south] },
  ]);

  await vendorPage.gotoFiltered({ profiles: [profile] });
  await expect(vendorPage.getSummaryTotal("vendors")).toHaveText("2 sets");
  await expect(vendorPage.getFigure("median")).toHaveText("1.5 vendors");
  await expect(vendorPage.getFigure("range")).toHaveText("1–2 vendors");

  await expect(vendorPage.getRowCells("vendor", first)).toHaveText([first, "2", "2"]);
  await expect(vendorPage.getRowCells("vendor", second)).toHaveText([second, "1", "2"]);

  await vendorPage.showRegionTable();
  await expect(vendorPage.getRowCells("region", south)).toHaveText([south, "2", "2"]);
  await expect(vendorPage.getRowCells("region", north)).toHaveText([north, "1", "2"]);
});
