import { describe, expect, it } from "vite-plus/test";

import {
  extractNoteFacts,
  legacyNoteToMarkdown,
  parseColourStatement,
  parseDateStatement,
  parseNoteDate,
} from "./notes";
import { nameKey } from "./transform";

const catalogue = new Map<string, ReadonlySet<string>>([
  ["GMK", new Set(["WS1", "CR", "N9"])],
  ["Signature Plastics ABS", new Set(["WAN", "GTL"])],
  ["Pantone", new Set(["533 C"])],
  ["RAL Classic", new Set(["9010"])],
  ["RAL Design", new Set(["000 90 00"])],
]);

function extract(notes: string | null, vendors: Array<string> = []) {
  return extractNoteFacts({
    notes,
    vendorKeys: vendors.map(nameKey),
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
        { system_name: "GMK", color_code: "WS1" },
        { system_name: "GMK", color_code: "CR" },
        { system_name: "GMK", color_code: "N9" },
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

  it("reports codes missing from the catalogue", () => {
    expect(parseColourStatement("SP colors: WAN, BBJ", catalogue)).toStrictEqual({
      colours: [
        { system_name: "Signature Plastics ABS", color_code: "WAN" },
        { system_name: "Signature Plastics ABS", color_code: "BBJ" },
      ],
      unknown: [{ system_name: "Signature Plastics ABS", color_code: "BBJ" }],
    });
  });

  it.each(["Colors: WS1, CR", "GMK colors: something custom", "Cherry colors: WS1"])(
    "ignores %s",
    (line) => {
      expect(parseColourStatement(line, catalogue)).toBeUndefined();
    },
  );
});

describe("extractNoteFacts", () => {
  it("moves keyset dates and colours out of the note", () => {
    const facts = extract("ETA Q4 2025\nGMK colors: WS1, CR\nKitting notes stay");
    expect(facts).toStrictEqual({
      notes: "Kitting notes stay",
      eta: { date: "2025-10-01", precision: "quarter" },
      listingDates: new Map(),
      colours: [
        { system_name: "GMK", color_code: "WS1" },
        { system_name: "GMK", color_code: "CR" },
      ],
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
      { system_name: "GMK", color_code: "WS1" },
      { system_name: "GMK", color_code: "ZZ9" },
    ]);
    expect(facts.notes).toBeNull();
    expect(facts.issues.map((issue) => issue.reason)).toStrictEqual(["legacy_note_new_colours"]);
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
