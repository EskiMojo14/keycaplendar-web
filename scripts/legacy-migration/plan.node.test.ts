import { describe, expect, it } from "vite-plus/test";

import type { KeysetImageKind } from "#/routes/_signed-in/manage/keysets/-image-paths";

import {
  type CurrentKeyset,
  planDeletions,
  planEmptiedProfiles,
  planKeysetWrites,
  reconcileListings,
} from "./plan";
import type { ImportedKeyset, ListingColumns } from "./transform";

function listing(overrides: Partial<ListingColumns> = {}): ListingColumns {
  return {
    vendor_name: "Drop",
    url: null,
    regions: [],
    gb_end: null,
    ship_date: null,
    ship_date_precision: null,
    eta: null,
    eta_precision: null,
    ...overrides,
  };
}

function imported(overrides: Partial<ImportedKeyset> = {}): ImportedKeyset {
  return {
    id: "legacy-one",
    columns: {
      created_at: "2025-12-31T09:30:00.120Z",
      updated_at: "2026-02-03T18:45:00.340Z",
      profile: "GMK",
      colorway: "Olivia",
      revision: null,
      status_override: null,
      ic_date: "2026-01-01",
      gb_launch: null,
      gb_launch_precision: "day",
      gb_end: null,
      thumbnail: "https://example.com/thumbs%2Folivia.png",
      square_thumbnail: "https://example.com/image-list%2Folivia.png",
      details: "https://geekhack.org/index.php?topic=1.0",
      sales_graph: null,
      sales_graph_third_party: null,
      notes: null,
      shipped: false,
      short_id: "aliasOne01",
      ship_date: null,
      ship_date_precision: null,
      eta: null,
      eta_precision: null,
      sculpt: null,
    },
    designers: ["Olivia"],
    listings: [listing({ vendor_name: "NovelKeys", regions: ["America"] })],
    material: null,
    colours: [],
    prices: [],
    issues: [],
    ...overrides,
  };
}

const storedCopy = (source: string, kind: KeysetImageKind = "thumbnail") =>
  `https://storage.example.com/${kind}/copy-of/${source}`;
const isStoredCopy = (url: string, source: string, kind: KeysetImageKind) =>
  url === storedCopy(source, kind);

function current(keyset: ImportedKeyset, overrides: Partial<CurrentKeyset> = {}): CurrentKeyset {
  const { sales_graph, sales_graph_third_party, ...columns } = keyset.columns;
  return {
    ...columns,
    thumbnail: storedCopy(keyset.columns.thumbnail),
    square_thumbnail: storedCopy(keyset.columns.square_thumbnail, "squareThumbnail"),
    sales_images:
      sales_graph === null
        ? []
        : [
            {
              id: 1,
              url: storedCopy(sales_graph, "salesGraph"),
              third_party: sales_graph_third_party ?? false,
            },
          ],
    sales_image_id: sales_graph === null ? null : 1,
    id: keyset.id,
    seed_color: "#123456",
    material: keyset.material,
    designers: keyset.designers,
    colours: keyset.colours,
    prices: keyset.prices.map(({ listing: index, ...price }) => ({
      ...price,
      listing_id: index === null ? null : index + 1,
    })),
    listings: keyset.listings.map((item, index) => ({ ...item, listing_id: index + 1 })),
    ...overrides,
  };
}

describe("reconcileListings", () => {
  it("keeps matching listings and pairs repeated vendors in order", () => {
    const changes = reconcileListings({
      existing: [
        { ...listing({ url: "https://drop.com/b" }), listing_id: 7 },
        { ...listing({ url: "https://drop.com/a" }), listing_id: 3 },
        { ...listing({ vendor_name: "KBDfans" }), listing_id: 5 },
      ],
      desired: [
        listing({ url: "https://drop.com/a" }),
        listing({ url: "https://drop.com/c" }),
        listing({ vendor_name: "NovelKeys", regions: ["America"] }),
      ],
    });
    expect(changes).toEqual({
      update: [{ ...listing({ url: "https://drop.com/c" }), listing_id: 7 }],
      insert: [listing({ vendor_name: "NovelKeys", regions: ["America"] })],
      delete: [5],
      ids: [3, 7, null],
    });
  });

  it("pairs a vendor's listings by URL and regions before order", () => {
    const korea = listing({ url: "https://drop.com/kr", regions: ["South Korea"] });
    const global = listing({ url: "https://drop.com/kr", regions: ["Global"] });
    const changes = reconcileListings({
      existing: [
        { ...korea, listing_id: 1 },
        { ...global, listing_id: 2 },
      ],
      desired: [global, korea],
    });
    expect(changes).toEqual({ insert: [], update: [], delete: [], ids: [2, 1] });
  });

  it("updates a listing whose ship date or ETA changes", () => {
    const changes = reconcileListings({
      existing: [{ ...listing(), listing_id: 1 }],
      desired: [listing({ ship_date: "2022-01-01", ship_date_precision: "month" })],
    });
    expect(changes.update).toEqual([
      { ...listing({ ship_date: "2022-01-01", ship_date_precision: "month" }), listing_id: 1 },
    ]);
  });

  it("moves a regional vendor's listing to its base vendor in place", () => {
    const regional = listing({ vendor_name: "zFrontier (CN)", regions: ["China"] });
    const changes = reconcileListings({
      existing: [{ ...regional, listing_id: 42 }],
      desired: [{ ...regional, vendor_name: "zFrontier" }],
      baseVendor: (name) => (name === "zFrontier (CN)" ? "zFrontier" : name),
    });
    expect(changes).toEqual({
      insert: [],
      update: [{ ...regional, vendor_name: "zFrontier", listing_id: 42 }],
      delete: [],
      ids: [42],
    });
  });
});

describe("planKeysetWrites", () => {
  it("creates a keyset that does not exist yet and copies its thumbnails", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map(),
      importedIds: new Set(),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        keysetId: "legacy-one",
        isNew: true,
        imageSources: {
          thumbnail: keyset.columns.thumbnail,
          square_thumbnail: keyset.columns.square_thumbnail,
        },
        listings: { insert: keyset.listings, update: [], delete: [], ids: [null] },
      }),
    ]);
  });

  it("sets a material the legacy data names, but leaves one it does not", () => {
    const named = imported({ material: "PBT" });
    const unnamed = imported({
      id: "legacy-two",
      columns: { ...named.columns, short_id: "aliasTwo02" },
    });
    const plan = planKeysetWrites({
      imported: [named, unnamed],
      current: new Map([
        ["legacy-one", current(named, { material: "ABS" })],
        ["legacy-two", current(unnamed, { material: "ABS" })],
      ]),
      importedIds: new Set(["legacy-one", "legacy-two"]),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        keysetId: "legacy-one",
        material: "PBT",
        changedColumns: ["material"],
      }),
    ]);
    expect(plan.unchanged).toBe(1);
  });

  it("skips a tracked keyset that already matches", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan).toMatchObject({ writes: [], unchanged: 1 });
  });

  it("adopts a matching keyset that was not imported by the script", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({ isNew: false, changedColumns: [], imageSources: {} }),
    ]);
  });

  it("updates changed columns and keeps the stored thumbnail and its seed colour", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [{ ...keyset, columns: { ...keyset.columns, colorway: "Olivia++" } }],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        keysetId: "legacy-one",
        changedColumns: ["colorway"],
        imageSources: {},
        seedColor: "#123456",
      }),
    ]);
    expect(plan.writes[0]?.columns.thumbnail).toBe(storedCopy(keyset.columns.thumbnail));
  });

  it("copies the thumbnail again when the legacy thumbnail changes", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        ["legacy-one", current(keyset, { thumbnail: storedCopy("https://example.com/old.png") })],
      ]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan.writes[0]).toMatchObject({
      imageSources: { thumbnail: keyset.columns.thumbnail },
      seedColor: null,
    });
  });

  it("copies the square thumbnail of a keyset still using its 16:9 one, keeping its seed colour", () => {
    const keyset = imported();
    const thumbnail = storedCopy(keyset.columns.thumbnail);
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([["legacy-one", current(keyset, { square_thumbnail: thumbnail })]]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        imageSources: { square_thumbnail: keyset.columns.square_thumbnail },
        seedColor: "#123456",
      }),
    ]);
  });

  it("copies a thumbnail in an old format again, keeping its seed colour and stored copy", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
      isCurrentCopy: (_url, _source, kind) => kind !== "thumbnail",
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        changedColumns: [],
        imageSources: { thumbnail: keyset.columns.thumbnail },
        seedColor: "#123456",
      }),
    ]);
    expect(plan.writes[0]?.columns.thumbnail).toBe(storedCopy(keyset.columns.thumbnail));
  });

  it("retries a thumbnail still at its legacy URL, such as after a failed copy", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        ["legacy-one", current(keyset, { thumbnail: keyset.columns.thumbnail, seed_color: null })],
      ]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        changedColumns: [],
        imageSources: { thumbnail: keyset.columns.thumbnail },
      }),
    ]);
  });

  it("copies a new sales graph and keeps a copied one", () => {
    const sales = "https://i.postimg.cc/sales.png";
    const keyset = imported();
    keyset.columns.sales_graph = sales;
    keyset.columns.sales_graph_third_party = false;
    const stored = current(keyset);
    const unchanged = planKeysetWrites({
      imported: [keyset],
      current: new Map([["legacy-one", stored]]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(unchanged).toMatchObject({ writes: [], unchanged: 1 });

    const added = planKeysetWrites({
      imported: [keyset],
      current: new Map([["legacy-one", { ...stored, sales_images: [], sales_image_id: null }]]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(added.writes).toEqual([
      expect.objectContaining({
        imageSources: { sales_graph: sales },
        salesImage: null,
        seedColor: "#123456",
      }),
    ]);
  });

  describe("without a recorded sales image", () => {
    const sales = "https://i.postimg.cc/sales.png";
    const editors = { id: 7, url: "https://example.com/round-1.png", third_party: true };
    function planSales(images: CurrentKeyset["sales_images"], { isImported = true } = {}) {
      const keyset = imported();
      keyset.columns.sales_graph = sales;
      keyset.columns.sales_graph_third_party = false;
      const stored = current(keyset, { sales_images: images, sales_image_id: null });
      const plan = planKeysetWrites({
        imported: [keyset],
        current: new Map([["legacy-one", stored]]),
        importedIds: new Set(isImported ? ["legacy-one"] : []),
        isStoredCopy,
      });
      return plan.writes;
    }

    it.each([
      ["legacy URL", sales, { sales_graph: sales }],
      ["stored copy", storedCopy(sales, "salesGraph"), {}],
    ])("records an image with the %s instead of adding another", (_, url, imageSources) => {
      const image = { id: 8, url, third_party: false };
      expect(planSales([editors, image])).toEqual([
        expect.objectContaining({ salesImage: image, imageSources }),
      ]);
    });

    it("replaces a keyset's only image on its first import", () => {
      expect(planSales([editors], { isImported: false })).toEqual([
        expect.objectContaining({ salesImage: editors }),
      ]);
    });

    it("keeps an editor's image on later imports", () => {
      expect(planSales([editors])).toEqual([expect.objectContaining({ salesImage: null })]);
    });
  });

  it("adds or updates changed prices, keeping matching and other prices", () => {
    const base = { listing: 0, currency: "USD" };
    const stored = { listing_id: 1, currency: "USD" };
    const keyset = imported({
      prices: [
        { ...base, name: "Base", amount: "129.00" },
        { ...base, name: "Novelties", amount: "45" },
        { listing: null, name: "Deskmat", amount: "30", currency: "USD" },
      ],
    });
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        [
          "legacy-one",
          current(keyset, {
            prices: [
              { ...stored, name: "Base", amount: "129" },
              { ...stored, name: "Novelties", amount: "40" },
              { ...stored, name: "Spacebars", amount: "35" },
            ],
          }),
        ],
      ]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        changedColumns: [],
        prices: [
          { ...base, name: "Novelties", amount: "45" },
          { listing: null, name: "Deskmat", amount: "30", currency: "USD" },
        ],
      }),
    ]);
  });

  it("keeps a price with the listing it belongs to when a vendor has several", () => {
    const china = listing({ vendor_name: "zFrontier", url: "https://zfrontier.com/a" });
    const global = listing({ vendor_name: "zFrontier", url: "https://en.zfrontier.com/a" });
    const price = { name: "Base", amount: "129", currency: "USD" };
    const keyset = imported({ listings: [global, china], prices: [{ ...price, listing: 1 }] });
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        [
          "legacy-one",
          current(keyset, {
            listings: [
              { ...china, listing_id: 4 },
              { ...global, listing_id: 9 },
            ],
            prices: [{ ...price, listing_id: 9 }],
          }),
        ],
      ]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        listings: { insert: [], update: [], delete: [], ids: [9, 4] },
        prices: [{ ...price, listing: 1 }],
      }),
    ]);
  });

  it("adds the prices of listings to insert", () => {
    const price = { listing: 0, name: "Base", amount: "129", currency: "USD" };
    const keyset = imported({ prices: [price] });
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map(),
      importedIds: new Set(),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([expect.objectContaining({ isNew: true, prices: [price] })]);
  });

  it("keeps the prices of a regional vendor's listing moving to its base vendor", () => {
    const regional = listing({ vendor_name: "zFrontier (CN)", regions: ["China"] });
    const price = { listing: 0, name: "Base", amount: "129", currency: "USD" };
    const keyset = imported({
      listings: [{ ...regional, vendor_name: "zFrontier" }],
      prices: [price],
    });
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        [
          "legacy-one",
          current(keyset, {
            listings: [{ ...regional, listing_id: 42 }],
            prices: [{ name: "Base", amount: "129", currency: "USD", listing_id: 42 }],
          }),
        ],
      ]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
      regionalVendors: new Map([["zFrontier (CN)", "zFrontier"]]),
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        listings: {
          insert: [],
          update: [{ ...regional, vendor_name: "zFrontier", listing_id: 42 }],
          delete: [],
          ids: [42],
        },
        prices: [],
      }),
    ]);
  });

  it("clears a sales graph the legacy keyset no longer has", () => {
    const keyset = imported();
    const salesImage = { id: 1, url: storedCopy("https://a.example/s.png"), third_party: false };
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        ["legacy-one", current(keyset, { sales_images: [salesImage], sales_image_id: 1 })],
      ]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan.writes).toEqual([
      expect.objectContaining({
        changedColumns: ["sales_graph", "sales_graph_third_party"],
        salesImage,
        imageSources: {},
      }),
    ]);
  });

  it("adds colours the keyset does not have yet, keeping its others", () => {
    const keyset = imported({
      colours: [
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "GMK ABS", color_code: "WS1" },
      ],
    });
    const plan = planKeysetWrites({
      imported: [keyset],
      current: new Map([
        [
          "legacy-one",
          current(keyset, {
            colours: [
              { system_name: "GMK ABS", color_code: "CR" },
              { system_name: "Generic", color_code: "Red" },
            ],
          }),
        ],
      ]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
    });
    expect(plan.writes[0]?.colours).toEqual([{ system_name: "GMK ABS", color_code: "WS1" }]);
  });

  it("writes when only designers change", () => {
    const keyset = imported();
    const plan = planKeysetWrites({
      imported: [{ ...keyset, designers: ["Olivia", "Bowl"] }],
      current: new Map([["legacy-one", current(keyset)]]),
      importedIds: new Set(["legacy-one"]),
      isStoredCopy,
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
      isStoredCopy,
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
      isStoredCopy,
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
      isStoredCopy,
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

describe("planEmptiedProfiles", () => {
  it("lists profiles that keysets move away from and stop using", () => {
    const profiles = new Map([
      ["moved", { profile: "MT3 ABS" }],
      ["moved-and-deleted", { profile: "DSA PBT" }],
      ["deleted", { profile: "DSA PBT" }],
      ["kept", { profile: "MT3 PBT" }],
      ["other", { profile: "GMK" }],
    ]);
    const writes = [
      { keysetId: "moved", columns: { ...imported().columns, profile: "MT3" } },
      { keysetId: "moved-and-deleted", columns: { ...imported().columns, profile: "DSA" } },
    ];
    expect(planEmptiedProfiles({ current: profiles, writes, deletions: ["deleted"] })).toEqual([
      "DSA PBT",
      "MT3 ABS",
    ]);
  });

  it("keeps profiles emptied only by deletions", () => {
    const profiles = new Map([["deleted", { profile: "DCS" }]]);
    expect(planEmptiedProfiles({ current: profiles, writes: [], deletions: ["deleted"] })).toEqual(
      [],
    );
  });
});
