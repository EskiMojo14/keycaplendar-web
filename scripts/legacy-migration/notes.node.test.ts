import { describe, expect, it } from "vite-plus/test";

import {
  extractNoteFacts,
  legacyNoteToMarkdown,
  manufacturerColourSystem,
  parseColourStatement,
  parseDateStatement,
  parseNoteDate,
} from "./notes";
import { nameKey } from "./transform";

const catalogue = new Map<string, ReadonlySet<string>>([
  ["GMK ABS", new Set(["WS1", "CR", "N9"])],
  ["GMK PBT", new Set(["XW1"])],
  ["Signature Plastics ABS", new Set(["WA", "GTL"])],
  ["Signature Plastics PBT", new Set(["WAN"])],
  ["Pantone", new Set(["533 C"])],
  ["RAL Classic", new Set(["9010"])],
  ["RAL Design", new Set(["000 90 00"])],
]);

function extract(notes: string | null, vendors: Array<string> = []) {
  return extractNoteFacts({
    notes,
    vendorKeys: vendors.map((vendor) => [nameKey(vendor)]),
    colourCatalogue: catalogue,
    nameKey,
  });
}

describe("parseNoteDate", () => {
  it.each([
    ["12 April 2021", { date: "2021-04-12", precision: "day" }],
    ["April 12th, 2021", { date: "2021-04-12", precision: "day" }],
    ["2021-04-12", { date: "2021-04-12", precision: "day" }],
    ["Sept 2021", { date: "2021-09-01", precision: "month" }],
    ["Q4 2025", { date: "2025-10-01", precision: "quarter" }],
    ["2022", { date: "2022-01-01", precision: "year" }],
  ])("reads %s", (text, expected) => {
    expect(parseNoteDate(text)).toStrictEqual(expected);
  });

  it.each(["mid April 2021", "late 2026", "31 February 2021", "soon"])(
    "does not read %s",
    (text) => {
      expect(parseNoteDate(text)).toBeUndefined();
    },
  );
});

describe("parseDateStatement", () => {
  it("reads a keyset ship date and keeps the rest of the clause", () => {
    expect(parseDateStatement("Shipped April 2021; resold on Mechmarket")).toStrictEqual({
      kind: "ship",
      date: { date: "2021-04-01", precision: "month" },
      rest: "resold on Mechmarket",
    });
  });

  it("reads a vendor after a dash", () => {
    expect(parseDateStatement("ETA Q4 2025 - NovelKeys")).toStrictEqual({
      kind: "eta",
      date: { date: "2025-10-01", precision: "quarter" },
      vendor: "NovelKeys",
      rest: "",
    });
  });

  it("reads a vendor before shipped", () => {
    expect(parseDateStatement("NovelKeys shipped January 2022.")).toStrictEqual({
      kind: "ship",
      date: { date: "2022-01-01", precision: "month" },
      vendor: "NovelKeys",
      rest: "",
    });
  });

  it("ignores vague dates", () => {
    expect(parseDateStatement("Shipped mid 2021")).toBeUndefined();
  });
});

describe("parseColourStatement", () => {
  it("reads codes in the named system", () => {
    expect(parseColourStatement("GMK colors: WS1, cr and N9", catalogue)).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "GMK ABS", color_code: "WS1" },
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "GMK ABS", color_code: "N9" },
      ],
    });
  });

  it("normalises Pantone and RAL codes", () => {
    expect(parseColourStatement("Pantone colours: PQ-533C", catalogue)).toStrictEqual({
      unknown: [],
      colours: [{ system_name: "Pantone", color_code: "533 C" }],
    });
    expect(parseColourStatement("RAL colors: 9010 & 000.90.00", catalogue)).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "RAL Classic", color_code: "9010" },
        { system_name: "RAL Design", color_code: "000 90 00" },
      ],
    });
  });

  it.each([
    "Pantone colors: alphas PQ-9064c & 7493c, mods PQ-2274c & 4197c",
    "Pantone colors: 487C, 202C, 6C",
    "GMK colors: CR N9",
  ])("leaves %j, with a code outside its system's format, in the note", (line) => {
    expect(parseColourStatement(line, catalogue)).toBeUndefined();
  });

  it("reports codes missing from the catalogue", () => {
    expect(parseColourStatement("SP colors: WA, BBJ", catalogue)).toStrictEqual({
      colours: [
        { system_name: "Signature Plastics ABS", color_code: "WA" },
        { system_name: "Signature Plastics ABS", color_code: "BBJ" },
      ],
      unknown: [{ system_name: "Signature Plastics ABS", color_code: "BBJ" }],
    });
  });

  it("reads a list naming the system before each code", () => {
    expect(
      parseColourStatement("Colors: GMK CR, RAL 9010, RAL 000 90 00", catalogue),
    ).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "RAL Classic", color_code: "9010" },
        { system_name: "RAL Design", color_code: "000 90 00" },
      ],
    });
  });

  it("carries a list's system on to the codes after it", () => {
    expect(
      parseColourStatement("Colors: GMK's WS1, cr, & N9; Pantones PQ-533c and 7422 U", catalogue),
    ).toStrictEqual({
      unknown: [{ system_name: "Pantone", color_code: "7422 U" }],
      colours: [
        { system_name: "GMK ABS", color_code: "WS1" },
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "GMK ABS", color_code: "N9" },
        { system_name: "Pantone", color_code: "533 C" },
        { system_name: "Pantone", color_code: "7422 U" },
      ],
    });
  });

  it("reads codes before any system in the default system", () => {
    expect(
      parseColourStatement(
        "Colors: CR, WS1, RAL 9010",
        catalogue,
        manufacturerColourSystem({ manufacturer: "GMK", material: null }),
      ),
    ).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "GMK ABS", color_code: "WS1" },
        { system_name: "RAL Classic", color_code: "9010" },
      ],
    });
  });

  it("gives each code the system for its material", () => {
    expect(
      parseColourStatement("Colors: GMK CR, XW1; SP WAN, GTL", catalogue)?.colours,
    ).toStrictEqual([
      { system_name: "GMK ABS", color_code: "CR" },
      { system_name: "GMK PBT", color_code: "XW1" },
      { system_name: "Signature Plastics PBT", color_code: "WAN" },
      { system_name: "Signature Plastics ABS", color_code: "GTL" },
    ]);
  });

  it("reads a two-word, plural possessive system name in a list", () => {
    expect(
      parseColourStatement("Colors: GMK CR; Signature Plastics' WA, GTL", catalogue),
    ).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "Signature Plastics ABS", color_code: "WA" },
        { system_name: "Signature Plastics ABS", color_code: "GTL" },
      ],
    });
  });

  it.each([
    "Colors: WS1, CR",
    "Colors: GMK T9 off-white, CR black",
    "Colors: GMK CR, custom Purple",
    "Colors: Pantone 13-0630 TN, GMK CR",
    "GMK colors: something custom",
    "Cherry colors: WS1",
  ])("ignores %s", (line) => {
    expect(parseColourStatement(line, catalogue)).toBeUndefined();
  });
});

describe("manufacturerColourSystem", () => {
  it("reads only known PBT codes for a Signature Plastics PBT set", () => {
    const system = manufacturerColourSystem({
      manufacturer: "Signature Plastics",
      material: "PBT",
    });
    expect(parseColourStatement("Colors: WAN", catalogue, system)?.colours).toStrictEqual([
      { system_name: "Signature Plastics PBT", color_code: "WAN" },
    ]);
    expect(parseColourStatement("Colors: WAN, GTL", catalogue, system)).toBeUndefined();
  });

  it("gives Signature Plastics no system for a material it has no codes for", () => {
    expect(
      manufacturerColourSystem({ manufacturer: "Signature Plastics", material: "Aluminium" }),
    ).toBeUndefined();
  });

  it("gives no system for manufacturers without one", () => {
    expect(
      manufacturerColourSystem({ manufacturer: "Keyreative", material: null }),
    ).toBeUndefined();
    expect(manufacturerColourSystem({ manufacturer: null, material: null })).toBeUndefined();
  });
});

describe("extractNoteFacts", () => {
  it("moves keyset dates and colours out of the note", () => {
    const facts = extract("ETA Q4 2025\nGMK colors: WS1, CR\nKitting notes stay");
    expect(facts).toStrictEqual({
      notes: "Kitting notes stay",
      eta: { date: "2025-10-01", precision: "quarter" },
      listingDates: new Map(),
      colours: [
        { system_name: "GMK ABS", color_code: "WS1" },
        { system_name: "GMK ABS", color_code: "CR" },
      ],
      prices: [],
      issues: [],
    });
  });

  it("returns null when nothing remains", () => {
    expect(extract("Shipped April 2021").notes).toBeNull();
  });

  it("keeps an ETA superseded by a ship date in the note", () => {
    const facts = extract("ETA Q1 2021\nShipped April 2021");
    expect(facts.shipDate).toStrictEqual({ date: "2021-04-01", precision: "month" });
    expect(facts.eta).toBeUndefined();
    expect(facts.notes).toBe("ETA Q1 2021");
  });

  it("puts a vendor's date on its only matching listing", () => {
    const facts = extract("Shipped March 2022 - Novel Keys", ["Prototypist", "NovelKeys"]);
    expect(facts.listingDates).toStrictEqual(
      new Map([[1, { ship: { date: "2022-03-01", precision: "month" } }]]),
    );
    expect(facts.notes).toBeNull();
  });

  it("keeps a date for an unmatched vendor and raises an issue", () => {
    const facts = extract("Shipped March 2022 - Mechs & Co", ["NovelKeys"]);
    expect(facts.notes).toBe("Shipped March 2022 - Mechs & Co");
    expect(facts.issues.map((issue) => issue.reason)).toStrictEqual([
      "legacy_note_vendor_unmatched",
    ]);
  });

  it("keeps conflicting dates and raises an issue", () => {
    const facts = extract("Shipped April 2021\nShipped May 2021");
    expect(facts.shipDate).toBeUndefined();
    expect(facts.notes).toBe("Shipped April 2021\nShipped May 2021");
    expect(facts.issues.map((issue) => issue.reason)).toStrictEqual([
      "legacy_note_conflicting_dates",
    ]);
  });

  it("assigns colours missing from the catalogue and raises an issue", () => {
    const facts = extract("GMK colors: WS1, ZZ9");
    expect(facts.colours).toStrictEqual([
      { system_name: "GMK ABS", color_code: "WS1" },
      { system_name: "GMK ABS", color_code: "ZZ9" },
    ]);
    expect(facts.notes).toBeNull();
    expect(facts.issues.map((issue) => issue.reason)).toStrictEqual(["legacy_note_new_colours"]);
  });

  it("raises one issue for the colour lines it cannot read", () => {
    const facts = extract(
      "GMK colors: RO2, CR, metallic gold\nGMK Colours:\nWS1, CR\nColors: GMK WS1",
    );
    expect(facts.colours).toStrictEqual([{ system_name: "GMK ABS", color_code: "WS1" }]);
    expect(facts.notes).toBe("GMK colors: RO2, CR, metallic gold\nGMK Colours:\nWS1, CR");
    expect(facts.issues).toStrictEqual([
      {
        reason: "legacy_note_colours_unread",
        details:
          'The colours in "GMK colors: RO2, CR, metallic gold", "GMK Colours:" stayed in the note because the import could not read them. Assign them to the keyset by hand.',
      },
    ]);
  });

  it.each([
    "Keycap colors: Base/Legend",
    "Three GMK colors: RO1, 2B, and N5",
    "Colorway inspired by dusk",
  ])("raises no issue for %j, which is not labelled as colours", (line) => {
    expect(extract(line).issues).toStrictEqual([]);
  });

  it("puts a date naming several vendors on each of their listings", () => {
    const facts = extract("Shipped Jan 2021 - CannonKeys & Desk[H]ero", [
      "Desk[H]ero",
      "NovelKeys",
      "CannonKeys",
    ]);
    const ship = { ship: { date: "2021-01-01", precision: "month" } };
    expect(facts.listingDates).toStrictEqual(
      new Map([
        [2, ship],
        [0, ship],
      ]),
    );
    expect(facts.notes).toBeNull();
  });

  it("keeps a date naming several vendors when one does not match", () => {
    const facts = extract("Shipped Jan 2021 - CannonKeys & Desk[H]ero", ["CannonKeys"]);
    expect(facts.listingDates).toStrictEqual(new Map());
    expect(facts.issues.map((issue) => issue.reason)).toStrictEqual([
      "legacy_note_vendor_unmatched",
    ]);
  });

  it("does not read an earlier sentence as a vendor", () => {
    const facts = extract("Designed by the creator of this site! :)  Shipped April 2021");
    expect(facts.issues).toStrictEqual([]);
    expect(facts.notes).toBe("Designed by the creator of this site! :)  Shipped April 2021");
  });
});

describe("extractNoteFacts sculpts", () => {
  it.each(["Sculpt: 1-1-2-3-4-4", "Sculpt 1-1-2-3-4-4."])("reads %s", (line) => {
    const facts = extract(`${line}\nPricing to follow`);
    expect(facts.sculpt).toBe("1-1-2-3-4-4");
    expect(facts.notes).toBe("Pricing to follow");
  });

  it.each([
    ["Uniform R3", "Shipped elsewhere"],
    ["Signature Plastics uniform R3", "Signature Plastics\nShipped elsewhere"],
  ])("reads %j as a uniform sculpt", (line, notes) => {
    const facts = extract(`${line}\nShipped elsewhere`);
    expect(facts.sculpt).toBe("3-3-3-3-3-3");
    expect(facts.notes).toBe(notes);
  });

  it.each(["Alphas also available in uniform R3", "(CADR Base is Uniform R3)"])(
    "keeps %j, which does not describe the whole set, in the note",
    (line) => {
      const facts = extract(line);
      expect(facts.sculpt).toBeUndefined();
      expect(facts.notes).toBe(line);
    },
  );

  it("keeps different sculpts in the note", () => {
    const facts = extract("Sculpt: 1-1-2-3-4-4\nSculpt: 1-2-3-4-4-4");
    expect(facts.sculpt).toBeUndefined();
    expect(facts.notes).toBe("Sculpt: 1-1-2-3-4-4\nSculpt: 1-2-3-4-4-4");
  });
});

describe("legacyNoteToMarkdown", () => {
  it("keeps line breaks and turns bullet lines into a list", () => {
    const note = [
      "Typemachina's GB pricing (USD):",
      "• Base $129",
      "•Dark Alphas $79",
      "Shipping extra",
      "from the UK",
    ].join("\n");
    expect(legacyNoteToMarkdown(note)).toBe(
      [
        "Typemachina's GB pricing (USD):",
        "",
        "- Base $129",
        "- Dark Alphas $79",
        "",
        "Shipping extra\\",
        "from the UK",
      ].join("\n"),
    );
  });

  it("separates paragraphs at blank lines", () => {
    expect(legacyNoteToMarkdown("First\n\nSecond")).toBe("First\n\nSecond");
  });

  it("escapes Markdown syntax in the text", () => {
    expect(legacyNoteToMarkdown("# 1 *best* set\n1. not a list")).toBe(
      String.raw`\# 1 \*best\* set\
1\. not a list`,
    );
  });
});

function reasons(facts: ReturnType<typeof extract>) {
  return facts.issues.map((issue) => issue.reason);
}

describe("extractNoteFacts prices", () => {
  it("reads a vendor's price list onto its listing", () => {
    const facts = extract(
      [
        "Typemachina's GB pricing (USD):",
        "• Base $129",
        "•Dark Alphas: $79.50",
        "- Extension – $35",
        "Shipped April 2021",
      ].join("\n"),
      ["NovelKeys", "Typemachina"],
    );
    const price = { listingIndex: 1, currency: "USD" };
    expect(facts.prices).toStrictEqual([
      { ...price, name: "Base", amount: "129" },
      { ...price, name: "Dark Alphas", amount: "79.50" },
      { ...price, name: "Extension", amount: "35" },
    ]);
    expect(facts.notes).toBeNull();
    expect(facts.issues).toStrictEqual([]);
  });

  it("reads a GB price list without a vendor and kit names with slashes", () => {
    const facts = extract("GB pricing (USD):\n• 40s/Alice $24");
    expect(facts.prices).toStrictEqual([{ name: "40s/Alice", amount: "24", currency: "USD" }]);
  });

  it("reads an unattributed price list", () => {
    const facts = extract("Pricing (EUR):\nBase €99\n\nThanks!");
    expect(facts.prices).toStrictEqual([{ name: "Base", amount: "99", currency: "EUR" }]);
    expect(facts.notes).toBe("Thanks!");
  });

  it.each([
    ["no currency", "GB pricing:\n• Base $129"],
    ["an unknown vendor", "Mechs & Co pricing (USD):\n• Base $129"],
    ["tiers", "Pricing (USD):\n• Base: $137\\125\\112 @250\\500\\1000"],
    ["a minimum order", "Pricing (USD):\n• Base $129 (MOQ 250)"],
    ["a cancelled kit", "Pricing (USD):\n• Base $129\n• Numpad: $40 - CANCELED"],
    ["a mismatched symbol", "Pricing (USD):\n• Base €129"],
    ["two currencies", "Pricing (USD):\n• Base: $129 / €119"],
  ])("leaves a list with %s for review", (_, note) => {
    const facts = extract(note, ["NovelKeys"]);
    expect(facts.prices).toStrictEqual([]);
    expect(facts.notes).toBe(note);
    expect(reasons(facts)).toStrictEqual(["legacy_note_prices_unread"]);
  });

  it("leaves a price without a heading in the note for review", () => {
    const facts = extract("GB price $180 USD\nShipped April 2021");
    expect(facts.prices).toStrictEqual([]);
    expect(facts.notes).toBe("GB price $180 USD");
    expect(facts.issues).toStrictEqual([
      {
        reason: "legacy_note_prices_unread",
        details: 'Other prices stayed in the note: "GB price $180 USD".',
      },
    ]);
  });

  it("explains every price left in the note in one issue", () => {
    const facts = extract("GB pricing:\n• Base $129\n\nSold for 200 EUR in 2023");
    expect(facts.issues).toStrictEqual([
      {
        reason: "legacy_note_prices_unread",
        details:
          'The prices under "GB pricing:" stayed in the note because the heading does not give a three-letter currency code. Other prices stayed in the note: "Sold for 200 EUR in 2023".',
      },
    ]);
  });

  it("raises no issue when every price is read", () => {
    expect(extract("Pricing (USD):\n• Base $129").issues).toStrictEqual([]);
  });
});
