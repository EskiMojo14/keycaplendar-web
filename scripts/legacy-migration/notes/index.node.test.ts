import { describe, expect, it } from "vite-plus/test";

import { extractNoteFacts, legacyNoteToMarkdown, parseDateStatement, parseNoteDate } from ".";
import { nameKey } from "../transform";
import { catalogue } from "./catalogue.fixture";
import { manufacturerColourSystem } from "./colours";

function extract(
  notes: string | null,
  vendors: Array<string> = [],
  {
    manufacturer = null,
    colorway = "Example",
  }: { manufacturer?: string | null; colorway?: string } = {},
) {
  return extractNoteFacts({
    notes,
    vendorKeys: vendors.map((vendor) => [nameKey(vendor)]),
    colourCatalogue: catalogue,
    defaultColourSystem: manufacturerColourSystem({ manufacturer, material: null }),
    colorway,
    nameKey,
  });
}

function assignedColours(facts: ReturnType<typeof extract>) {
  return facts.colours.map((colour) => `${colour.system_name} ${colour.color_code}`);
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

  it.each([
    ["GMK colors: Alphas WS1(CR), Mods/Mono N9(CR)", ["GMK ABS WS1", "GMK ABS CR", "GMK ABS N9"]],
    ["SP colors: GTL/WA alphas", ["Signature Plastics ABS GTL", "Signature Plastics ABS WA"]],
    [
      "SP colors WA (purple) and GTL (green)",
      ["Signature Plastics ABS WA", "Signature Plastics ABS GTL"],
    ],
    ["GMK PBT colors: XW1 white", ["GMK PBT XW1"]],
    [
      "RAL colors: 9010-P Pure White & 000 90 00 (legends)",
      ["RAL Classic 9010", "RAL Design 000 90 00"],
    ],
    ["Pantone 533C blue", ["Pantone 533 C"]],
    ["GMK colors: WS1, CR (aka SP GTL)", ["GMK ABS WS1", "GMK ABS CR"]],
    ["Colors same as R1: GMK WS1; RAL 9010 mods", ["GMK ABS WS1", "RAL Classic 9010"]],
  ])("assigns the codes described in %j, which stays in the note", (line, expected) => {
    const facts = extract(line);
    expect(assignedColours(facts)).toStrictEqual(expected);
    expect(facts.notes).toBe(line);
    expect(facts.issues).toStrictEqual([]);
  });

  it.each(["Stock colors: WS1, CR", "Colors WS1, CR", "Alpha color is WS1 on CR"])(
    "reads %j in the default manufacturer's system",
    (line) => {
      const facts = extract(line, [], { manufacturer: "GMK" });
      expect(assignedColours(facts)).toStrictEqual(["GMK ABS WS1", "GMK ABS CR"]);
      expect(facts.issues).toStrictEqual([]);
    },
  );

  it("reads a list under a heading, up to a line without codes", () => {
    const notes = "GMK Colours:\n• Beige (Dark): WS1, CR\nN9\nRAL 9010\nGB ran in 2021\nCR";
    const facts = extract(notes);
    expect(assignedColours(facts)).toStrictEqual([
      "GMK ABS WS1",
      "GMK ABS CR",
      "GMK ABS N9",
      "RAL Classic 9010",
    ]);
    expect(facts.notes).toBe(notes);
    expect(facts.issues).toStrictEqual([]);
  });

  it("reads a list past a colour without a code, and raises an issue naming it", () => {
    const facts = extract("GMK colors:\nWS1 base\nCustom gold legends\nCR mods");
    expect(assignedColours(facts)).toStrictEqual(["GMK ABS WS1", "GMK ABS CR"]);
    expect(facts.issues).toStrictEqual([
      {
        reason: "legacy_note_colours_unread",
        details: expect.stringContaining('"GMK colors:" (Custom)'),
      },
    ]);
  });

  it.each([
    ["GMK colors:\nDay+ R2 = WS1 on N9\nNight = CR", ["GMK ABS WS1", "GMK ABS N9"]],
    // Pantone and RAL codes are otherwise read without a label.
    ["Colors:\nDay+ R2 = RAL 9010\nNight = Pantone 533 C", ["RAL Classic 9010"]],
  ])("reads only the keyset's own colours in %j, which lists several sets", (notes, colours) => {
    expect(assignedColours(extract(notes, [], { colorway: "Day+" }))).toStrictEqual(colours);
  });

  it("reads colours after a date on the same line", () => {
    const facts = extract("Shipped June 2025; SP colors GTL, WA legends");
    expect(facts.shipDate).toStrictEqual({ date: "2025-06-01", precision: "month" });
    expect(assignedColours(facts)).toStrictEqual([
      "Signature Plastics ABS GTL",
      "Signature Plastics ABS WA",
    ]);
  });

  it.each([
    ["GMK colors: WS1, CR, metallic gold", ["GMK ABS WS1", "GMK ABS CR"], "metallic"],
    ["Colors: GMK WS1; custom purple #8e71a2", ["GMK ABS WS1"], "custom, #8e71a2"],
    ["Pantone colors: 533C, 6C", ["Pantone 533 C"], "6C"],
    ["Colors: GMK CR base; Pantone's Rhodamine Red", ["GMK ABS CR"], "Rhodamine Red"],
    ["GMK colors: CR alphas, ZZ9 mods", ["GMK ABS CR"], "ZZ9"],
  ])(
    "assigns the codes it can read in %j and raises an issue for the rest",
    (line, expected, unread) => {
      const facts = extract(line);
      expect(assignedColours(facts)).toStrictEqual(expected);
      expect(facts.issues).toStrictEqual([
        {
          reason: "legacy_note_colours_unread",
          details: `The import assigned the colour codes it recognised in the note, but could not read part of "${line}" (${unread}). Assign any missing colours to the keyset by hand.`,
        },
      ]);
    },
  );

  it("raises one issue for the colour lines it does not assign", () => {
    const facts = extract(
      "Matching SP colors: WA, GTL\nColors similar to Pantone 533c\nGMK Colours:\nColors: GMK WS1",
    );
    expect(assignedColours(facts)).toStrictEqual(["GMK ABS WS1"]);
    expect(facts.issues).toStrictEqual([
      {
        reason: "legacy_note_colours_unread",
        details:
          'The colours in "Matching SP colors: WA, GTL", "Colors similar to Pantone 533c", "GMK Colours:" stayed in the note because the import could not read them. Assign them to the keyset by hand.',
      },
    ]);
  });

  it.each(["GMK colors: CR not used, WS1 base", "Set doesn't use GMK CR color"])(
    "assigns nothing from %j, which rules a colour out, and raises an issue",
    (line) => {
      const facts = extract(line);
      expect(assignedColours(facts)).toStrictEqual([]);
      expect(facts.issues.map((issue) => issue.reason)).toStrictEqual([
        "legacy_note_colours_unread",
      ]);
    },
  );

  it.each(["Keycap colors: Base/Legend", "Colorway inspired by dusk"])(
    "raises no issue for %j, which gives no colours",
    (line) => {
      expect(extract(line).issues).toStrictEqual([]);
    },
  );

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
