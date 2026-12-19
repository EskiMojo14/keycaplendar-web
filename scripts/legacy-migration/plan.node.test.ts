import { describe, expect, it } from "vite-plus/test";

import { type CurrentKeyset, planDeletions, planKeysetWrites, reconcileListings } from "./plan";
import type { ImportedKeyset } from "./transform";

function imported(overrides: Partial<ImportedKeyset> = {}): ImportedKeyset {
  return {
    id: "legacy-one",
    columns: {
      profile: "GMK",
      colorway: "Olivia",
      revision: null,
      status_override: null,
      ic_date: "2026-01-01",
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      thumbnail: "https://example.com/thumbs%2Folivia.png",
      details: "https://geekhack.org/index.php?topic=1.0",
      sales_graph: null,
      sales_graph_third_party: null,
      notes: null,
      shipped: false,
      short_id: "aliasOne01",
    },
    designers: ["Olivia"],
    listings: [{ vendor_name: "NovelKeys", url: null, regions: ["America"], gb_end: null }],
    issues: [],
    ...overrides,
  };
}

function current(keyset: ImportedKeyset, overrides: Partial<CurrentKeyset> = {}): CurrentKeyset {
  return {
    ...keyset.columns,
    id: keyset.id,
    seed_color: "#123456",
    designers: keyset.designers,
    listings: keyset.listings.map((listing, index) => ({ ...listing, listing_id: index + 1 })),
    ...overrides,
  };
}

describe("reconcileListings", () => {
  it("keeps matching listings and pairs repeated vendors in order", () => {
    const changes = reconcileListings(
      [
        {
          listing_id: 7,
          vendor_name: "Drop",
          url: "https://drop.com/b",
          regions: null,
          gb_end: null,
        },
        {
          listing_id: 3,
          vendor_name: "Drop",
          url: "https://drop.com/a",
          regions: null,
          gb_end: null,
        },
        { listing_id: 5, vendor_name: "KBDfans", url: null, regions: null, gb_end: null },
      ],
      [
        { vendor_name: "Drop", url: "https://drop.com/a", regions: null, gb_end: null },
        { vendor_name: "Drop", url: "https://drop.com/c", regions: null, gb_end: null },
        { vendor_name: "NovelKeys", url: null, regions: ["America"], gb_end: null },
      ],
    );
    expect(changes).toEqual({
      update: [
        {
          listing_id: 7,
          vendor_name: "Drop",
          url: "https://drop.com/c",
          regions: null,
          gb_end: null,
        },
      ],
      insert: [{ vendor_name: "NovelKeys", url: null, regions: ["America"], gb_end: null }],
      delete: [5],
    });
  });
});

describe("planKeysetWrites", () => {
  it("creates a keyset that does not exist yet and extracts its seed colour", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map(),
      importedIds: new Set(),
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        keysetId: "legacy-one",
        isNew: true,
        refreshSeed: true,
        listings: { insert: keyset.listings, update: [], delete: [] },
      }),
    ]);
  });

  it("skips a tracked keyset that already matches", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(["legacy-one"]),
    });
    expect(plan).toMatchObject({ writes: [], unchanged: 1 });
  });

  it("adopts a matching keyset that was not imported by the script", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(),
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({ isNew: false, changedColumns: [], refreshSeed: false }),
    ]);
  });

  it("updates changed columns and keeps the seed colour while the thumbnail is unchanged", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [{ ...keyset, columns: { ...keyset.columns, colorway: "Olivia++" } }],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(["legacy-one"]),
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        keysetId: "legacy-one",
        changedColumns: ["colorway"],
        refreshSeed: false,
        seedColor: "#123456",
      }),
    ]);
  });

  it("extracts the seed colour again when the thumbnail changes", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        ["legacy-one", current(keyset, { thumbnail: "https://example.com/old.png" })],
      ]),
      importedIds: new Set(["legacy-one"]),
    });
    expect(plan.writes[0]).toMatchObject({ refreshSeed: true, seedColor: null });
  });

  it("writes when only designers change", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [{ ...keyset, designers: ["Olivia", "Bowl"] }],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(["legacy-one"]),
    });
    expect(plan.writes[0]).toMatchObject({ changedColumns: [], designers: ["Olivia", "Bowl"] });
  });

  it("keeps the current short ID when the legacy alias belongs to another keyset", () => {
    const keyset = imported();
    const other = current(imported({ id: "other" }), { short_id: "aliasOne01" });
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        ["other", other],
        ["legacy-one", current(keyset, { short_id: "generated", colorway: "Old" })],
      ]),
      importedIds: new Set(["legacy-one"]),
    });
    expect(plan.writes[0]?.columns.short_id).toBe("generated");
    expect(plan.issues.get("legacy-one")).toEqual([
      expect.objectContaining({ reason: "legacy_short_id_conflict" }),
    ]);
  });

  it("generates a short ID for a new keyset whose alias is taken", () => {
    const other = current(imported({ id: "other" }));
    const plan = planKeysetWrites({
      imported: [imported()],
      current: new Map([["other", other]]),
      importedIds: new Set(),
      generateId: () => "fresh",
    });
    expect(plan.writes[0]?.columns.short_id).toBe("fresh");
  });

  it("collects each keyset's mapping issues", () => {
    const issue = { reason: "legacy_invalid_date", details: "Unreadable." };
    const plan = planKeysetWrites({
      imported: [imported({ issues: [issue] })],
      current: new Map(),
      importedIds: new Set(),
    });
    expect(plan.issues.get("legacy-one")).toEqual([issue]);
  });
});

describe("planDeletions", () => {
  it("deletes tracked keysets whose source is gone, keeping those still in the legacy data", () => {
    expect(
      planDeletions({
        importedIds: new Set(["kept", "gone"]),
        sourceIds: new Set(["kept"]),
      }),
    ).toEqual(["gone"]);
  });
});
