import * as v from "valibot";
import { expect, test } from "vite-plus/test";

import { legacyKeysetSchema, legacyKeysetsSchema } from "./legacy-keyset-schema.ts";

const legacyKeyset = {
  id: "example",
  alias: "Example",
  colorway: "Example",
  designer: ["Designer"],
  details: "https://example.com/details",
  gbEnd: "",
  gbLaunch: "Q1 2027",
  gbMonth: false,
  icDate: "2026-01-01",
  image: "https://example.com/example.png",
  notes: "",
  profile: "Example",
  sales: { img: "", thirdParty: false },
  shipped: false,
  vendors: [
    { name: "Example", region: "UK", storeLink: "" },
    { id: "vendor", name: "Example", region: "EU", storeLink: "", endDate: "2027-03-31" },
  ],
};

test("accepts legacy partial dates and vendors with or without optional fields", () => {
  const monthLaunch = { ...legacyKeyset, gbLaunch: "2026-12" };
  const noLaunch = { ...legacyKeyset, gbLaunch: "" };
  const result = v.parse(legacyKeysetsSchema, [legacyKeyset, monthLaunch, noLaunch]);

  expect(result).toEqual([legacyKeyset, monthLaunch, noLaunch]);
});

test("preserves additional legacy fields instead of discarding migration data", () => {
  const extended = {
    ...legacyKeyset,
    extra: "additional data",
    sales: { ...legacyKeyset.sales, extra: "sales data" },
    vendors: [{ ...legacyKeyset.vendors[0], extra: "vendor data" }],
  };

  expect(v.parse(legacyKeysetSchema, extended)).toEqual(extended);
});

test("rejects malformed keysets and vendor fields", () => {
  expect(v.safeParse(legacyKeysetSchema, { ...legacyKeyset, gbMonth: "yes" }).success).toBe(false);
  expect(v.safeParse(legacyKeysetSchema, { ...legacyKeyset, icDate: "not a date" }).success).toBe(
    false,
  );
  expect(v.safeParse(legacyKeysetSchema, { ...legacyKeyset, gbLaunch: "Q5 2027" }).success).toBe(
    false,
  );
  expect(v.safeParse(legacyKeysetSchema, { ...legacyKeyset, details: "not a URL" }).success).toBe(
    false,
  );
  expect(
    v.safeParse(legacyKeysetSchema, {
      ...legacyKeyset,
      vendors: [{ name: "Example", region: "UK", storeLink: 123 }],
    }).success,
  ).toBe(false);
});
