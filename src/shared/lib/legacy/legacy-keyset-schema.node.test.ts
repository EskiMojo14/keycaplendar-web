import * as v from "valibot";
import { expect, test } from "vite-plus/test";

import { legacyKeysetSchema, legacyKeysetsSchema } from "./legacy-keyset-schema";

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

test("requires at least one designer and accepts collaborations", () => {
  expect({ ...legacyKeyset, designer: [] }).not.toEqual(expect.schemaMatching(legacyKeysetSchema));
  const collaboration = { ...legacyKeyset, designer: ["Designer", "Collaborator"] };
  expect(collaboration).toEqual(expect.schemaMatching(legacyKeysetSchema));
});

test("rejects malformed keysets and vendor fields", () => {
  expect({ ...legacyKeyset, gbMonth: "yes" }).not.toEqual(
    expect.schemaMatching(legacyKeysetSchema),
  );
  expect({ ...legacyKeyset, icDate: "not a date" }).not.toEqual(
    expect.schemaMatching(legacyKeysetSchema),
  );
  expect({ ...legacyKeyset, gbLaunch: "Q5 2027" }).not.toEqual(
    expect.schemaMatching(legacyKeysetSchema),
  );
  expect({ ...legacyKeyset, details: "not a URL" }).not.toEqual(
    expect.schemaMatching(legacyKeysetSchema),
  );
  expect({
    ...legacyKeyset,
    vendors: [{ name: "Example", region: "UK", storeLink: 123 }],
  }).not.toEqual(expect.schemaMatching(legacyKeysetSchema));
});
