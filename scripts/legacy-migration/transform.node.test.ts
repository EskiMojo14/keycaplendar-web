import { describe, expect, it } from "vite-plus/test";

import type { LegacyKeyset } from "./legacy-source";
import {
  combineIssues,
  type ExistingCatalogue,
  mapLegacyKeyset,
  matchNames,
  parseColorway,
  parseLaunch,
  readProfileDetails,
  squareThumbnailUrl,
  thumbnailUrl,
  transformLegacyKeysets,
} from "./transform";

function legacyKeyset(overrides: Partial<LegacyKeyset> = {}): LegacyKeyset {
  return {
    id: "legacy-one",
    createdAt: "2025-12-31T09:30:00.120Z",
    updatedAt: "2026-02-03T18:45:00.340Z",
    alias: "aliasOne01",
    colorway: "Olivia",
    designer: ["Olivia"],
    details: "https://geekhack.org/index.php?topic=1.0",
    gbEnd: "2026-02-28",
    gbLaunch: "2026-02-01",
    gbMonth: false,
    icDate: "2026-01-01",
    image:
      "https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/keysets%2Folivia.png?alt=media",
    notes: "",
    profile: "GMK",
    sales: { img: "", thirdParty: false },
    shipped: false,
    vendors: [],
    ...overrides,
  };
}

function mapped(overrides: Partial<LegacyKeyset> = {}) {
  const result = mapLegacyKeyset(legacyKeyset(overrides));
  if (!result.success) throw new Error(result.rejected.reason);
  return result.keyset;
}

describe("parseLaunch", () => {
  it.each([
    ["", false, { date: null, precision: "day" }],
    ["2026-07-15", false, { date: "2026-07-15", precision: "day" }],
    ["2026-07-15", true, { date: "2026-07-01", precision: "month" }],
    ["2026-07", true, { date: "2026-07-01", precision: "month" }],
    ["Q3 2026", false, { date: "2026-07-01", precision: "quarter" }],
    ["q1 2027", true, { date: "2027-01-01", precision: "quarter" }],
  ])("reads %j with month precision %j", (value, isMonth, expected) => {
    expect(parseLaunch(value, isMonth)).toEqual(expected);
  });

  it.each(["2026-02-30", "2026-13", "Q5 2026", "July 2026"])("rejects %j", (value) => {
    expect(parseLaunch(value, false)).toBeUndefined();
  });
});

describe("parseColorway", () => {
  it.each(["Minty Fresh - CANCELED", "Minty Fresh CANCELED", "Minty Fresh -Cancelled"])(
    "imports the cancellation suffix in %j as a status",
    (value) => {
      expect(parseColorway(value)).toEqual({
        colorway: "Minty Fresh",
        cancelled: true,
        revision: null,
        issues: [],
      });
    },
  );

  it("imports a revision suffix, including on a cancelled set", () => {
    expect(parseColorway("Burgundy r2")).toMatchObject({ colorway: "Burgundy", revision: "r2" });
    expect(parseColorway("Rudy R3 - CANCELLED")).toMatchObject({
      colorway: "Rudy",
      revision: "r3",
      cancelled: true,
    });
  });

  it("raises an issue for markers it cannot import", () => {
    expect(parseColorway("nuSignal (Blue on Black R2)")).toMatchObject({
      colorway: "nuSignal (Blue on Black R2)",
      revision: null,
      issues: [expect.objectContaining({ reason: "legacy_revision_in_colorway" })],
    });
    expect(parseColorway("Cancelled Plans")).toMatchObject({
      colorway: "Cancelled Plans",
      cancelled: false,
      issues: [expect.objectContaining({ reason: "legacy_cancellation_unclear" })],
    });
  });

  it.each(["R2", "R4 Accent Kits"])("treats a leading R-number in %j as a row", (value) => {
    expect(parseColorway(value)).toEqual({
      colorway: value,
      cancelled: false,
      revision: null,
      issues: [],
    });
  });
});

describe("squareThumbnailUrl", () => {
  it("uses the square copy from the image-list folder", () => {
    expect(squareThumbnailUrl("https://example.com/o/keysets%2Fa.png?alt=media")).toBe(
      "https://example.com/o/image-list%2Fa.png?alt=media",
    );
  });
});

describe("thumbnailUrl", () => {
  it("uses the resized copy from the thumbs folder", () => {
    expect(thumbnailUrl("https://example.com/o/keysets%2Fa.png?alt=media")).toBe(
      "https://example.com/o/thumbs%2Fa.png?alt=media",
    );
  });
});

describe("mapLegacyKeyset", () => {
  it("maps the legacy fields", () => {
    expect(
      mapped({
        colorway: " Olivia r2 ",
        notes: "  Shipped April 2021 ",
        sales: { img: "https://example.com/sales.png", thirdParty: true },
        shipped: true,
        vendors: [
          {
            name: "NovelKeys",
            region: "America, Canada",
            storeLink: "https://novelkeys.com/olivia",
            endDate: "2026-03-01",
          },
          { name: "Prototypist", region: "", storeLink: "" },
        ],
      }),
    ).toEqual({
      id: "legacy-one",
      columns: {
        created_at: "2025-12-31T09:30:00.120Z",
        updated_at: "2026-02-03T18:45:00.340Z",
        profile: "GMK",
        colorway: "Olivia",
        revision: "r2",
        status_override: null,
        ic_date: "2026-01-01",
        gb_launch: "2026-02-01",
        gb_launch_precision: "day",
        gb_end: "2026-02-28",
        thumbnail:
          "https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/thumbs%2Folivia.png?alt=media",
        square_thumbnail:
          "https://firebasestorage.googleapis.com/v0/b/keycaplendar.appspot.com/o/image-list%2Folivia.png?alt=media",
        details: "https://geekhack.org/index.php?topic=1.0",
        sales_graph: "https://example.com/sales.png",
        sales_graph_third_party: true,
        notes: "Shipped April 2021",
        shipped: true,
        short_id: "aliasOne01",
        ship_date: null,
        ship_date_precision: null,
        eta: null,
        eta_precision: null,
        sculpt: null,
      },
      designers: ["Olivia"],
      listings: [
        {
          vendor_name: "NovelKeys",
          url: "https://novelkeys.com/olivia",
          regions: ["America", "Canada"],
          gb_end: "2026-03-01",
          ship_date: null,
          ship_date_precision: null,
          eta: null,
          eta_precision: null,
        },
        {
          vendor_name: "Prototypist",
          url: null,
          regions: [],
          gb_end: null,
          ship_date: null,
          ship_date_precision: null,
          eta: null,
          eta_precision: null,
        },
      ],
      material: null,
      colours: [],
      prices: [],
      issues: [],
    });
  });

  it("omits the third-party flag without a sales graph", () => {
    expect(mapped({ sales: { img: "", thirdParty: true } }).columns).toMatchObject({
      sales_graph: null,
      sales_graph_third_party: null,
    });
  });

  it("keeps the launch and drops an end date before it", () => {
    const keyset = mapped({ gbLaunch: "2026-03-01", gbEnd: "2026-02-01" });
    expect(keyset.columns).toMatchObject({ gb_launch: "2026-03-01", gb_end: null });
    expect(keyset.issues).toEqual([
      expect.objectContaining({ reason: "legacy_dates_out_of_order" }),
    ]);
  });

  it("imports unreadable dates as unknown and raises an issue", () => {
    const keyset = mapped({
      gbLaunch: "soon",
      gbEnd: "2026-02-30",
      vendors: [{ name: "Drop", region: "Global", storeLink: "", endDate: "never" }],
    });
    expect(keyset.columns).toMatchObject({ gb_launch: null, gb_end: null });
    expect(keyset.listings[0]?.gb_end).toBeNull();
    expect(keyset.issues.map((issue) => issue.reason)).toEqual([
      "legacy_invalid_date",
      "legacy_invalid_date",
      "legacy_invalid_date",
    ]);
  });

  it.each<[string, Partial<LegacyKeyset>]>([
    ["an empty colourway", { colorway: " - CANCELED" }],
    ["an empty profile", { profile: " " }],
    ["no designer", { designer: [" "] }],
    ["an unreadable IC date", { icDate: "2026-02-30" }],
    ["no image", { image: "" }],
    ["an empty alias", { alias: " " }],
  ])("rejects a keyset with %s", (_, overrides) => {
    expect(mapLegacyKeyset(legacyKeyset(overrides))).toMatchObject({
      success: false,
      rejected: { legacyId: "legacy-one" },
    });
  });
});

describe("combineIssues", () => {
  it("combines the details of issues with the same reason", () => {
    expect(
      combineIssues([
        { reason: "legacy_invalid_date", details: "The launch could not be read." },
        { reason: "legacy_dates_out_of_order", details: "The end is before the launch." },
        { reason: "legacy_invalid_date", details: "A vendor end could not be read." },
      ]),
    ).toEqual([
      {
        reason: "legacy_invalid_date",
        details: "The launch could not be read. A vendor end could not be read.",
      },
      { reason: "legacy_dates_out_of_order", details: "The end is before the launch." },
    ]);
  });
});

describe("matchNames", () => {
  it("prefers an existing record, ignoring case, spacing and punctuation", () => {
    const names = matchNames({ existing: ["G.M.K"], used: ["gmk", "GMK", "G M K"] });
    expect(names.resolve("gmk")).toBe("G.M.K");
    expect(names.created).toEqual([]);
    expect(names.variants.get("G.M.K")).toEqual(["G M K", "GMK", "gmk"]);
  });

  it("uses the most common legacy spelling, then capitalised spellings", () => {
    const names = matchNames({
      existing: [],
      used: ["Bowl", "BOWL", "BOWL", "Alpha", "alpha"],
    });
    expect(names.resolve("Bowl")).toBe("BOWL");
    expect(names.resolve("alpha")).toBe("Alpha");
    expect(names.created).toEqual(["Alpha", "BOWL"]);
    expect(names.variants).toEqual(
      new Map([
        ["BOWL", ["Bowl"]],
        ["Alpha", ["alpha"]],
      ]),
    );
  });

  it("keeps an exact existing name even when another record matches loosely", () => {
    const names = matchNames({ existing: ["Bowl", "BOWL"], used: ["BOWL"] });
    expect(names.resolve("BOWL")).toBe("BOWL");
    expect(names.variants.size).toBe(0);
  });
});

describe("readProfileDetails", () => {
  const materials = ["ABS", "PBT", "Aluminium"];

  it.each([
    ["MT3 ABS", "Susuwatari", { profile: "MT3", colorway: "Susuwatari", material: "ABS" }],
    ["WS Aluminum", "Iceberg", { profile: "WS", colorway: "Iceberg", material: "Aluminium" }],
    ["WS Aluminium", "Iceberg", { profile: "WS", colorway: "Iceberg", material: "Aluminium" }],
    ["Cherry", "BoW PBT", { profile: "Cherry", colorway: "BoW", material: "PBT" }],
    ["SA", "pbt Glow", { profile: "SA", colorway: "Glow", material: "PBT" }],
    ["MT3 PBT", "Foo PBT", { profile: "MT3", colorway: "Foo", material: "PBT" }],
  ])("splits %j and %j", (profile, colorway, expected) => {
    expect(readProfileDetails({ profile, colorway, materials })).toEqual({
      ...expected,
      sculpt: null,
      issues: [],
    });
  });

  it.each([
    ["ePBT", "Ivory"],
    ["NicePBT", "Mars"],
    ["ABS", "PBT"],
    ["Cherry", "PBTastic"],
    ["Awekeys", "Full Metal: Wild Ice"],
  ])("leaves %j and %j without a separate material word", (profile, colorway) => {
    expect(readProfileDetails({ profile, colorway, materials })).toEqual({
      profile,
      colorway,
      material: null,
      sculpt: null,
      issues: [],
    });
  });

  it.each([
    ["SA-R3", "1976", { colorway: "1976", sculpt: "3-3-3-3-3-3", material: null }],
    ["SA R3", "Mizu PBT", { colorway: "Mizu", sculpt: "3-3-3-3-3-3", material: "PBT" }],
    ["SA-P", "Stratus", { colorway: "Stratus", sculpt: null, material: "PBT" }],
  ])("reads the %j variant of SA", (profile, colorway, expected) => {
    expect(readProfileDetails({ profile, colorway, materials })).toEqual({
      profile: "SA",
      ...expected,
      issues: [],
    });
  });

  it("keeps a colourway naming a different material from the profile, for review", () => {
    expect(readProfileDetails({ profile: "MT3 ABS", colorway: "Foo PBT", materials })).toEqual({
      profile: "MT3",
      colorway: "Foo PBT",
      material: "ABS",
      sculpt: null,
      issues: [expect.objectContaining({ reason: "legacy_material_conflict" })],
    });
  });
});

describe("transformLegacyKeysets", () => {
  it("applies matched names and separates rejected keysets", () => {
    const result = transformLegacyKeysets(
      [
        legacyKeyset({
          designer: ["bowl", "Bowl"],
          vendors: [{ name: "novelkeys", region: "America", storeLink: "" }],
        }),
        legacyKeyset({ id: "legacy-two", designer: ["BOWL"], icDate: "" }),
      ],
      {
        profiles: ["GMK"],
        profileDefaults: new Map(),
        materials: [],
        designers: ["Bowl"],
        vendors: ["NovelKeys"],
        regions: ["America", "Asia", "China"],
        colours: new Map(),
      },
    );
    expect(result.keysets).toHaveLength(1);
    expect(result.keysets[0]).toMatchObject({
      designers: ["Bowl"],
      listings: [{ vendor_name: "NovelKeys" }],
    });
    expect(result.rejected).toEqual([
      { legacyId: "legacy-two", reason: 'The IC date "" could not be read.' },
    ]);
  });
  it("splits materials before matching profile names", () => {
    const result = transformLegacyKeysets(
      [legacyKeyset({ profile: "mt3 abs", colorway: "Susuwatari PBT" })],
      {
        profiles: ["MT3"],
        profileDefaults: new Map(),
        materials: ["ABS"],
        designers: [],
        vendors: [],
        regions: ["America", "Asia", "China"],
        colours: new Map(),
      },
    );
    expect(result.keysets[0]).toMatchObject({
      columns: { profile: "MT3", colorway: "Susuwatari PBT" },
      material: "ABS",
    });
    expect(result.profiles.created).toEqual([]);
  });

  it("keeps a variant's sculpt unless the note gives one", () => {
    const result = transformLegacyKeysets(
      [
        legacyKeyset({ profile: "SA-R3" }),
        legacyKeyset({ id: "legacy-two", profile: "SA-R3", notes: "Sculpt: 3-3-3-3-3" }),
      ],
      {
        profiles: ["SA"],
        profileDefaults: new Map(),
        materials: [],
        designers: [],
        vendors: [],
        regions: ["America", "Asia", "China"],
        colours: new Map(),
      },
    );
    expect(result.keysets.map((keyset) => keyset.columns.sculpt)).toEqual([
      "3-3-3-3-3-3",
      "3-3-3-3-3",
    ]);
  });

  it("reads codes without a system as the profile manufacturer's", () => {
    const result = transformLegacyKeysets(
      [
        legacyKeyset({ notes: "Colors: CR, WS1, RAL 9010" }),
        legacyKeyset({ id: "legacy-sa", profile: "SA", notes: "Colors: WA, BBJ" }),
        legacyKeyset({ id: "legacy-sa-pbt", profile: "SA PBT", notes: "Colors: WA" }),
      ],
      {
        profiles: ["GMK", "SA"],
        profileDefaults: new Map([
          ["GMK", { manufacturer: "GMK", material: "ABS" }],
          ["SA", { manufacturer: "Signature Plastics", material: null }],
        ]),
        materials: ["PBT"],
        designers: [],
        vendors: [],
        regions: ["America", "Asia", "China"],
        colours: new Map([
          ["GMK ABS", new Set(["CR", "WS1"])],
          ["Signature Plastics ABS", new Set(["WA", "BBJ"])],
          ["RAL Classic", new Set(["9010"])],
        ]),
      },
    );
    expect(result.keysets.map((keyset) => [keyset.colours, keyset.columns.notes])).toStrictEqual([
      [
        [
          { system_name: "GMK ABS", color_code: "CR" },
          { system_name: "GMK ABS", color_code: "WS1" },
          { system_name: "RAL Classic", color_code: "9010" },
        ],
        null,
      ],
      [
        [
          { system_name: "Signature Plastics ABS", color_code: "WA" },
          { system_name: "Signature Plastics ABS", color_code: "BBJ" },
        ],
        null,
      ],
      // A PBT set's unlabelled codes are read only when they are known PBT codes.
      [[], "Colors: WA"],
    ]);
  });

  it("extracts note facts using the matched vendor names", () => {
    const result = transformLegacyKeysets(
      [
        legacyKeyset({
          notes: "Shipped March 2022 - Novel Keys\nSP colors: WA, BBJ",
          vendors: [{ name: "novelkeys", region: "America", storeLink: "" }],
        }),
        legacyKeyset({ id: "legacy-two", notes: "SP colors: BBJ" }),
      ],
      {
        profiles: ["GMK"],
        profileDefaults: new Map(),
        materials: [],
        designers: [],
        vendors: ["NovelKeys"],
        regions: ["America", "Asia", "China"],
        colours: new Map([["Signature Plastics ABS", new Set(["WA"])]]),
      },
    );
    expect(result.keysets[0]).toMatchObject({
      columns: { notes: null },
      listings: [{ ship_date: "2022-03-01", ship_date_precision: "month" }],
    });
    expect(result.colours).toStrictEqual([
      { system_name: "Signature Plastics ABS", color_code: "BBJ" },
    ]);
  });

  it("adds colour codes the lookup knows without a review issue", () => {
    const result = transformLegacyKeysets(
      [legacyKeyset({ notes: "GMK colors: WS1, ZZ9" })],
      {
        profiles: ["GMK"],
        materials: [],
        designers: [],
        vendors: [],
        regions: ["America", "Asia", "China"],
        colours: new Map([["GMK ABS", new Set<string>()]]),
        profileDefaults: new Map(),
      },
      { colourHexLookup: { "GMK ABS": { WS1: "#f7f2ea" } } },
    );
    expect(result.colours).toStrictEqual([
      { system_name: "GMK ABS", color_code: "WS1" },
      { system_name: "GMK ABS", color_code: "ZZ9" },
    ]);
    expect(result.keysets[0]!.issues).toStrictEqual([
      expect.objectContaining({
        reason: "legacy_note_new_colours",
        details: expect.stringContaining("GMK ABS ZZ9."),
      }),
    ]);
  });

  describe("regional vendor names", () => {
    const catalogue: ExistingCatalogue = {
      profiles: ["GMK"],
      profileDefaults: new Map(),
      materials: [],
      designers: ["Olivia"],
      vendors: ["zFrontier"],
      regions: ["America", "Asia", "China"],
      colours: new Map(),
    };
    const global = { name: "zFrontier", region: "Asia", storeLink: "https://en.zfrontier.com/a" };
    const china = { name: "zFrontier (CN)", region: "China", storeLink: "https://zfrontier.com/a" };

    it("merges a regional name into its base vendor, keeping both listings", () => {
      const result = transformLegacyKeysets(
        [
          legacyKeyset({
            vendors: [global, china],
            notes: "Shipped March 2022 - zFrontier (CN)",
          }),
        ],
        catalogue,
      );
      expect(result.keysets[0]).toMatchObject({
        listings: [
          { vendor_name: "zFrontier", regions: ["Asia"], ship_date: null },
          { vendor_name: "zFrontier", regions: ["China"], ship_date: "2022-03-01" },
        ],
        issues: [],
      });
      expect(result.regionalVendors).toEqual(new Map([["zFrontier (CN)", "zFrontier"]]));
      expect(result.vendors.created).toEqual([]);
    });

    it("keeps a name whose base vendor is unknown", () => {
      const result = transformLegacyKeysets(
        [legacyKeyset({ vendors: [{ ...china, name: "Unknown (CN)" }] })],
        catalogue,
      );
      expect(result.keysets[0]!.listings).toMatchObject([{ vendor_name: "Unknown (CN)" }]);
      expect(result.regionalVendors).toEqual(new Map());
    });

    it("keeps the base vendor's listing when the regions and URL are the same", () => {
      const result = transformLegacyKeysets(
        [
          legacyKeyset({
            vendors: [
              { ...global, name: "zFrontier (CN)", region: "China" },
              { ...global, region: "China", endDate: "2026-03-01" },
            ],
            notes: "Shipped March 2022 - zFrontier (CN)",
          }),
        ],
        catalogue,
      );
      expect(result.keysets[0]).toMatchObject({
        listings: [{ vendor_name: "zFrontier", gb_end: "2026-03-01", ship_date: "2022-03-01" }],
        issues: [],
      });
      expect(result.keysets[0]!.listings).toHaveLength(1);
    });

    it("matches regions loosely, and leaves out unknown ones for review", () => {
      const result = transformLegacyKeysets(
        [legacyKeyset({ vendors: [{ ...global, region: "china,  Asia, CHINA, Atlantis  Isle" }] })],
        catalogue,
      );
      expect(result.keysets[0]!.listings).toMatchObject([{ regions: ["Asia", "China"] }]);
      expect(result.keysets[0]!.issues).toStrictEqual([
        {
          reason: "legacy_unknown_region",
          details: expect.stringContaining(`zFrontier's legacy region "Atlantis Isle"`),
        },
      ]);
      expect(result.unknownRegions).toEqual(new Map([["Atlantis Isle", 1]]));
    });

    it("matches the misspellings the regions migration corrects", () => {
      const result = transformLegacyKeysets(
        [legacyKeyset({ vendors: [{ ...global, region: "Turkey, turkiye, New Zeland" }] })],
        { ...catalogue, regions: ["New Zealand", "Türkiye"] },
      );
      expect(result.keysets[0]).toMatchObject({
        listings: [{ regions: ["New Zealand", "Türkiye"] }],
        issues: [],
      });
    });

    it("keeps listings of one vendor that differ only in unknown regions", () => {
      const result = transformLegacyKeysets(
        [
          legacyKeyset({
            vendors: [
              { ...global, region: "Foo" },
              { ...global, name: "zFrontier (CN)", region: "Bar", endDate: "2026-03-01" },
            ],
          }),
        ],
        catalogue,
      );
      expect(result.keysets[0]!.listings).toMatchObject([
        { vendor_name: "zFrontier", regions: [], gb_end: null },
        { vendor_name: "zFrontier", regions: [], gb_end: "2026-03-01" },
      ]);
      expect(result.keysets[0]!.issues.map(({ reason }) => reason)).toStrictEqual([
        "legacy_unknown_region",
        "legacy_unknown_region",
      ]);
    });

    it("raises an issue when listings of one vendor share a region", () => {
      const result = transformLegacyKeysets(
        [legacyKeyset({ vendors: [{ ...global, region: "China, Asia" }, china] })],
        catalogue,
      );
      expect(result.keysets[0]!.listings).toHaveLength(2);
      expect(result.keysets[0]!.issues).toStrictEqual([
        {
          reason: "legacy_listing_regions_shared",
          details: 'The zFrontier listings from "zFrontier" and "zFrontier (CN)" share China.',
        },
      ]);
    });
  });
});
