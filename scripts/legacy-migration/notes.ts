import type { BlockContent, List, Paragraph, PhrasingContent, Root } from "mdast";
import { toMarkdown } from "mdast-util-to-markdown";

import { normalizeColourCode } from "#/shared/lib/colour-codes";
import type { Enums } from "#types/supabase";

import manufacturerColours from "../colour-hex/manufacturer-colours.json" with { type: "json" };
import type { ReviewIssue } from "./transform";

type DatePrecision = Enums<"date_precision">;

export interface NoteDate {
  date: string;
  precision: DatePrecision;
}

const monthNumbers = new Map(
  ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].map(
    (month, index) => [month, index + 1],
  ),
);

function monthNumber(name: string) {
  return monthNumbers.get(name.slice(0, 3).toLowerCase());
}

function isoDate(year: string, month: number, day = 1) {
  const date = new Date(Date.UTC(Number(year), month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? date.toISOString().slice(0, 10)
    : undefined;
}

const monthName =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const dayMonthYear = new RegExp(`^(\\d{1,2})(?:st|nd|rd|th)?\\s+${monthName},?\\s+(\\d{4})$`, "i");
const monthDayYear = new RegExp(`^${monthName}\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})$`, "i");
const monthYear = new RegExp(`^${monthName},?\\s+(\\d{4})$`, "i");
const quarterYear = /^Q([1-4])\s+(\d{4})$/i;
const yearOnly = /^(\d{4})$/;
const isoDay = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Reads an explicit date from a note, at the precision it is written with.
 * Vague dates, such as `mid April` or `late 2026`, are not read.
 */
export function parseNoteDate(text: string): NoteDate | undefined {
  const value = text.trim();
  let match = dayMonthYear.exec(value);
  if (match) {
    const date = isoDate(match[3]!, monthNumber(match[2]!)!, Number(match[1]));
    return date ? { date, precision: "day" } : undefined;
  }
  match = monthDayYear.exec(value);
  if (match) {
    const date = isoDate(match[3]!, monthNumber(match[1]!)!, Number(match[2]));
    return date ? { date, precision: "day" } : undefined;
  }
  match = monthYear.exec(value);
  if (match) return { date: isoDate(match[2]!, monthNumber(match[1]!)!)!, precision: "month" };
  match = quarterYear.exec(value);
  if (match) {
    return { date: isoDate(match[2]!, (Number(match[1]) - 1) * 3 + 1)!, precision: "quarter" };
  }
  match = yearOnly.exec(value);
  if (match) return { date: `${match[1]}-01-01`, precision: "year" };
  match = isoDay.exec(value);
  if (match) {
    const date = isoDate(match[1]!, Number(match[2]), Number(match[3]));
    return date ? { date, precision: "day" } : undefined;
  }
  return undefined;
}

interface DateStatement {
  kind: "ship" | "eta";
  date: NoteDate;
  vendor?: string;
  /** Text after the date that stays in the note, such as resale history. */
  rest: string;
}

const statementStart = /^(shipped|eta)\s+(.+)$/i;
// The vendor cannot contain sentence punctuation, so earlier sentences are not read as one.
const vendorShipped = /^([^.!?:;]+?)\s+shipped\s+(.+?)\.?$/i;
const vendorSuffix = /\s+[-–—]\s+/;
const clauseEnd = /[.;]\s+|[.;]$/;

/**
 * Reads `Shipped April 2021`, `ETA Q4 2025 - Vendor`, `Vendor shipped
 * January 2022` and `Shipped April 2021; more text`.
 */
export function parseDateStatement(line: string): DateStatement | undefined {
  const start = statementStart.exec(line);
  if (start) {
    const kind = start[1]!.toLowerCase() === "eta" ? "eta" : "ship";
    const remainder = start[2]!;
    const end = clauseEnd.exec(remainder);
    const head = end ? remainder.slice(0, end.index) : remainder;
    const rest = end ? remainder.slice(end.index + end[0].length).trim() : "";
    const [dateText, ...vendorParts] = head.split(vendorSuffix);
    const date = parseNoteDate(dateText!);
    if (!date) return undefined;
    const vendor = vendorParts.join(" - ").trim();
    return { kind, date, ...(vendor ? { vendor } : {}), rest };
  }
  const shipped = vendorShipped.exec(line);
  if (shipped) {
    const date = parseNoteDate(shipped[2]!);
    if (date) return { kind: "ship", date, vendor: shipped[1]!.trim(), rest: "" };
  }
  return undefined;
}

/** The code in the named system's standard form, if it is one of its codes. */
function resolveCode(system_name: string, code: string) {
  const normalized = normalizeColourCode({ system_name, code });
  return normalized.success ? { system: system_name, code: normalized.code } : undefined;
}

/** GMK's PBT codes all start with X. */
const gmkPbtCode = /^X[A-Z0-9]{2,3}$/;

function resolveGmkCode(code: string) {
  const resolved = resolveCode("GMK ABS", code);
  return resolved && gmkPbtCode.test(resolved.code) ? resolveCode("GMK PBT", code) : resolved;
}

/** Signature Plastics' codes do not show their material, so only listed codes are PBT. */
function resolveSignaturePlasticsPbtCode(code: string) {
  const resolved = resolveCode("Signature Plastics PBT", code);
  return resolved && Object.hasOwn(manufacturerColours["Signature Plastics PBT"], resolved.code)
    ? resolved
    : undefined;
}

export interface ColourSystem {
  names: RegExp;
  resolve: (code: string) => { system: string; code: string } | undefined;
  /**
   * How to read codes that a set's material, rather than the note, places in
   * the system, for manufacturers whose codes do not show their material. A
   * material that is not listed has no codes.
   */
  resolveByMaterial?: Record<string, ColourSystem["resolve"]>;
}

function resolveSignaturePlasticsCode(code: string) {
  return resolveSignaturePlasticsPbtCode(code) ?? resolveCode("Signature Plastics ABS", code);
}

/** Colour systems by how notes name them, with each system's code format. */
const colourSystems: Array<ColourSystem> = [
  {
    names: /^gmk$/i,
    resolve: resolveGmkCode,
  },
  {
    names: /^(sp|signature plastics)$/i,
    resolve: resolveSignaturePlasticsCode,
    resolveByMaterial: {
      ABS: resolveSignaturePlasticsCode,
      PBT: resolveSignaturePlasticsPbtCode,
    },
  },
  {
    names: /^pantones?$/i,
    resolve: (code) => resolveCode("Pantone", code),
  },
  {
    names: /^rals?$/i,
    resolve: (code) => resolveCode("RAL Classic", code) ?? resolveCode("RAL Design", code),
  },
];

const colourLine = /^(.+?)\s+colou?rs?\s*:?\s+(.+?)\.?$/i;
const colourListLine = /^colou?rs?\s*:\s*(.+?)\.?$/i;
const possessive = /['’]s?$/i;
const whitespace = /\s+/;
const codeSeparator = /\s*(?:,\s*(?:&|and)?|&|\band\b|;)\s*/i;

export interface KeysetColour {
  system_name: string;
  color_code: string;
}

export interface ColourStatement {
  colours: Array<KeysetColour>;
  /** The colours whose codes are not in the catalogue yet. */
  unknown: Array<KeysetColour>;
}

function findColourSystem(name: string) {
  return colourSystems.find((system) => system.names.test(name.replace(possessive, "")));
}

/**
 * The colour system a manufacturer's codes belong to, for lists that give codes
 * without naming a system. None when the manufacturer has no system, or no
 * codes for the material. For a PBT set, only known PBT codes are read when the
 * manufacturer's codes do not show their material.
 */
export function manufacturerColourSystem({
  manufacturer,
  material,
}: {
  manufacturer: string | null;
  material: string | null;
}): ColourSystem | undefined {
  const system = manufacturer === null ? undefined : findColourSystem(manufacturer);
  if (!system?.resolveByMaterial || material === null) return system;
  const resolve = Object.hasOwn(system.resolveByMaterial, material)
    ? system.resolveByMaterial[material]
    : undefined;
  return resolve && { ...system, resolve };
}

/**
 * Splits `GMK L9` or `Signature Plastics BBJ` into its system and code, trying
 * the longer system name first. Returns `undefined` when it names no system.
 */
function splitSystemPrefix(item: string): { system: ColourSystem; code: string } | undefined {
  const words = item.split(whitespace);
  for (const length of [2, 1]) {
    if (words.length <= length) continue;
    const system = findColourSystem(words.slice(0, length).join(" "));
    if (system) return { system, code: words.slice(length).join(" ") };
  }
  return undefined;
}

/**
 * The codes of a colour line with the system each belongs to: one system
 * before `colors`, or a plain `Colors:` list where a system before a code
 * carries on to the codes after it. Codes before any system in a list belong
 * to `defaultSystem`, the keyset manufacturer's system.
 */
function readColourItems(line: string, defaultSystem: ColourSystem | undefined) {
  const items: Array<{ system: ColourSystem; code: string }> = [];
  const single = colourLine.exec(line);
  const singleSystem = single && findColourSystem(single[1]!.trim());
  if (singleSystem) {
    for (const code of single[2]!.split(codeSeparator).filter(Boolean)) {
      items.push({ system: singleSystem, code: code.trim() });
    }
    return items;
  }

  const list = colourListLine.exec(line);
  if (!list) return undefined;
  let system = defaultSystem;
  for (const item of list[1]!.split(codeSeparator).filter(Boolean)) {
    const prefixed = splitSystemPrefix(item.trim());
    if (prefixed) system = prefixed.system;
    if (!system) return undefined;
    items.push({ system, code: prefixed?.code ?? item.trim() });
  }
  return items;
}

/**
 * Reads `GMK colors: WS1, CR` and similar lines naming one colour system, and
 * `Colors: GMK L9, RAL 8019` lists naming a system before their codes, or
 * starting with codes in `defaultSystem`.
 * Returns `undefined` for lines it does not understand, including codes that do
 * not fit their system's format.
 */
export function parseColourStatement(
  line: string,
  catalogue: ReadonlyMap<string, ReadonlySet<string>>,
  defaultSystem?: ColourSystem,
): ColourStatement | undefined {
  const items = readColourItems(line, defaultSystem);
  if (!items?.length) return undefined;

  const colours: Array<KeysetColour> = [];
  for (const { system, code } of items) {
    const resolved = system.resolve(code);
    if (!resolved || !catalogue.has(resolved.system)) return undefined;
    colours.push({ system_name: resolved.system, color_code: resolved.code });
  }

  const unknown = colours.filter(
    (colour) => !catalogue.get(colour.system_name)?.has(colour.color_code),
  );
  return { colours, unknown };
}

/** `Colors`, or a colour system's name and `colors`, starting a line. */
const colourLabel = /^(?:(.+?)\s+)?colou?rs?(?:\s*:|\s|$)/i;

/**
 * Whether a line is labelled as giving colours, such as `Colors: …`,
 * `GMK colors: …` or a `Pantone colors:` heading, whether or not
 * `parseColourStatement` can read it.
 */
export function namesColours(line: string) {
  const label = colourLabel.exec(line);
  return label !== null && (label[1] === undefined || findColourSystem(label[1]) !== undefined);
}

export interface ListingDates {
  ship?: NoteDate;
  eta?: NoteDate;
}

const sculptLine = /^sculpt:?\s+(\S.*?)\.?$/i;
// A line that is only `Uniform R3`, optionally after Signature Plastics' name.
const uniformRow = /^(?:(?<rest>signature plastics|sp)\s+)?uniform\s+r(?<row>\d)\.?$/i;

/** The sculpt a line gives, and the rest of the line, which stays in the note. */
function parseSculpt(line: string) {
  const sculpt = sculptLine.exec(line)?.[1];
  if (sculpt !== undefined) return { sculpt, rest: "" };
  const uniform = uniformRow.exec(line)?.groups;
  if (uniform) return { sculpt: Array(6).fill(uniform.row).join("-"), rest: uniform.rest ?? "" };
  return undefined;
}

export interface NotePrice {
  /** The listing the price belongs to, by its index in the keyset's listings. */
  listingIndex?: number;
  name: string;
  /** The exact decimal amount. */
  amount: string;
  currency: string;
}

const priceHeading =
  /^(?:(.+?)\s+)??(?:(?:gb|group buy|pre-order)\s+)?(?:pricing|prices)(?:\s*\(([^)]*)\))?:?$/i;
const vendorPossessive = /'s?$/;
const currencyCode = /^[A-Z]{3}$/;
const priceItem =
  /^(?:[•·▪◦]\s*|[-*]\s+)?([^$€£@\\]+?)\s*[:–—-]?\s*([$€£])\s?(\d{1,5}(?:\.\d{1,2})?)$/;
const currencySymbol = /[$€£]/;
const priceMention = /[$€£]\s?\d|\d\s?(?:USD|EUR|GBP|CAD|AUD)\b/;
const symbolCurrencies: Record<string, ReadonlySet<string>> = {
  $: new Set(["USD", "CAD", "AUD", "NZD", "SGD", "HKD"]),
  "€": new Set(["EUR"]),
  "£": new Set(["GBP"]),
};
const nonItemNames = /^(?:pricing|prices?|total|shipping)$/i;

/**
 * Reads price blocks: a heading such as `NovelKeys' GB pricing (USD):`
 * followed by one `Kit $129` line per kit. A block is read only when its
 * currency is given, its vendor (if named) matches exactly one listing and
 * every line is a single price; otherwise it stays in the note. Any price
 * left in the note, in a list or not, raises one review issue. Returns the
 * indices of the lines read.
 */
function readPriceBlocks({
  lines,
  vendorKeys,
  nameKey,
  facts,
}: {
  lines: ReadonlyArray<string>;
  vendorKeys: ReadonlyArray<ReadonlyArray<string>>;
  nameKey: (name: string) => string;
  facts: NoteFacts;
}) {
  const read = new Set<number>();
  const inBlocks = new Set<number>();
  const unreadReasons: Array<string> = [];
  const keys = new Set<string>();
  for (const [start, heading] of lines.entries()) {
    const match = priceHeading.exec(heading);
    if (!match) continue;
    let end = start + 1;
    while (end < lines.length && lines[end] && currencySymbol.test(lines[end]!)) end++;
    const items = lines.slice(start + 1, end);
    if (!items.length) continue;

    for (let index = start; index < end; index++) inBlocks.add(index);
    const unread = (reason: string) =>
      unreadReasons.push(`The prices under "${heading}" stayed in the note because ${reason}.`);
    const currency = match[2]?.trim();
    if (!currency || !currencyCode.test(currency)) {
      unread("the heading does not give a three-letter currency code");
      continue;
    }
    const vendor = match[1]?.replace(vendorPossessive, "").trim();
    let listingIndex: number | undefined;
    if (vendor) {
      const matches = vendorKeys.flatMap((listingKeys, index) =>
        listingKeys.includes(nameKey(vendor)) ? [index] : [],
      );
      if (matches.length !== 1) {
        unread(`${vendor} does not match exactly one of the keyset's listings`);
        continue;
      }
      listingIndex = matches[0];
    }

    const prices: Array<NotePrice> = [];
    const unclear = items.find((item) => {
      const price = priceItem.exec(item);
      if (!price || !symbolCurrencies[price[2]!]?.has(currency)) return true;
      const name = price[1]!.trim();
      const key = `${listingIndex ?? ""}\0${nameKey(name)}\0${currency}`;
      if (!name || nonItemNames.test(name) || keys.has(key)) return true;
      keys.add(key);
      prices.push({
        ...(listingIndex === undefined ? {} : { listingIndex }),
        name,
        amount: price[3]!,
        currency,
      });
      return false;
    });
    if (unclear !== undefined) {
      unread(`"${unclear}" is not a single price in ${currency}`);
      continue;
    }
    facts.prices.push(...prices);
    for (let index = start; index < end; index++) read.add(index);
  }
  // Any other price, such as a one-line `GB price $180 USD`, needs a reviewer.
  const lonePrices = lines.filter((line, index) => !inBlocks.has(index) && priceMention.test(line));
  if (lonePrices.length) {
    unreadReasons.push(
      `Other prices stayed in the note: ${lonePrices.map((line) => `"${line}"`).join(", ")}.`,
    );
  }
  // Issues are kept once per keyset and reason, so one issue lists every cause.
  if (unreadReasons.length) {
    facts.issues.push({ reason: "legacy_note_prices_unread", details: unreadReasons.join(" ") });
  }
  return read;
}

export interface NoteFacts {
  /** The note without the extracted facts, or `null` when nothing remains. */
  notes: string | null;
  shipDate?: NoteDate;
  eta?: NoteDate;
  sculpt?: string;
  /** Dates for listings, by their index in the keyset's listings. */
  listingDates: Map<number, ListingDates>;
  colours: Array<KeysetColour>;
  prices: Array<NotePrice>;
  issues: Array<ReviewIssue>;
}

const lineBreak = /\r?\n/;
const vendorSeparator = /\s*(?:&|,|\band\b)\s*/i;

interface Candidate {
  lineIndex: number;
  statement: DateStatement;
  listingIndex?: number;
}

function formatDate(date: NoteDate) {
  return `${date.date} (${date.precision})`;
}

/**
 * Extracts ship dates, ETAs and colours from a legacy note, following
 * notes/legacy-note-extraction-rules.txt. Anything ambiguous stays in the note,
 * with a review issue when it looked like a fact that could not be placed.
 */
export function extractNoteFacts({
  notes,
  vendorKeys,
  colourCatalogue,
  defaultColourSystem,
  nameKey,
}: {
  notes: string | null;
  /**
   * Loose name keys of the legacy vendor names each of the keyset's listings
   * came from, in listing order.
   */
  vendorKeys: ReadonlyArray<ReadonlyArray<string>>;
  colourCatalogue: ReadonlyMap<string, ReadonlySet<string>>;
  /** The system of codes a `Colors:` list gives without naming one. */
  defaultColourSystem?: ColourSystem | undefined;
  nameKey: (name: string) => string;
}): NoteFacts {
  const facts: NoteFacts = {
    notes,
    listingDates: new Map(),
    colours: [],
    prices: [],
    issues: [],
  };
  if (!notes) return facts;

  const lines = notes.split(lineBreak).map((line) => line.trim());
  const replacements = new Map<number, string>();
  const priceLines = readPriceBlocks({ lines, vendorKeys, nameKey, facts });
  for (const lineIndex of priceLines) replacements.set(lineIndex, "");
  const candidates: Array<Candidate> = [];

  const unreadColours: Array<string> = [];
  const sculpts = new Map<number, { sculpt: string; rest: string }>();
  for (const [lineIndex, line] of lines.entries()) {
    if (priceLines.has(lineIndex)) continue;
    const sculpt = parseSculpt(line);
    if (sculpt) {
      sculpts.set(lineIndex, sculpt);
      continue;
    }

    const statement = parseDateStatement(line);
    if (statement) {
      if (statement.vendor === undefined) {
        candidates.push({ lineIndex, statement });
        continue;
      }
      // A statement naming several vendors applies to each of their listings.
      const vendors = statement.vendor.split(vendorSeparator).filter(Boolean);
      const matches = vendors.map((vendor) =>
        vendorKeys.flatMap((keys, index) => (keys.includes(nameKey(vendor)) ? [index] : [])),
      );
      const unplaced = vendors.filter((_, index) => matches[index]!.length !== 1);
      if (unplaced.length) {
        facts.issues.push({
          reason: "legacy_note_vendor_unmatched",
          details: `The note "${line}" names ${unplaced.join(" and ")}, which ${unplaced.length === 1 ? "does" : "do"} not match exactly one of the keyset's listings, so its date stayed in the note.`,
        });
      } else {
        for (const [listingIndex] of matches)
          candidates.push({ lineIndex, statement, listingIndex });
      }
      continue;
    }

    const colours = parseColourStatement(line, colourCatalogue, defaultColourSystem);
    if (!colours) {
      if (namesColours(line)) unreadColours.push(line);
      continue;
    }
    facts.colours.push(...colours.colours);
    replacements.set(lineIndex, "");
    if (colours.unknown.length) {
      facts.issues.push({
        reason: "legacy_note_new_colours",
        details: `The note "${line}" uses colour codes that were not in the catalogue, so the import added them without hex values: ${colours.unknown
          .map((colour) => `${colour.system_name} ${colour.color_code}`)
          .join(", ")}. Check them for typos and add their hex values.`,
      });
    }
  }

  if (unreadColours.length) {
    facts.issues.push({
      reason: "legacy_note_colours_unread",
      details: `The colours in ${unreadColours.map((line) => `"${line}"`).join(", ")} stayed in the note because the import could not read them. Assign them to the keyset by hand.`,
    });
  }

  // Several different sculpts make the note ambiguous, so they stay in it.
  const sculptValues = new Set(Array.from(sculpts.values(), ({ sculpt }) => sculpt));
  if (sculptValues.size === 1) {
    [facts.sculpt] = sculptValues;
    for (const [lineIndex, { rest }] of sculpts) replacements.set(lineIndex, rest);
  }

  // Each target takes one date of each kind; several make the note ambiguous.
  const groups = new Map<string, Array<Candidate>>();
  for (const candidate of candidates) {
    const key = `${candidate.statement.kind}:${candidate.listingIndex ?? "keyset"}`;
    groups.set(key, [...(groups.get(key) ?? []), candidate]);
  }
  const shipped = (listingIndex?: number) =>
    groups.has("ship:keyset") || (listingIndex !== undefined && groups.has(`ship:${listingIndex}`));

  for (const group of groups.values()) {
    const [first] = group;
    const { kind } = first!.statement;
    const distinct = new Set(group.map((candidate) => formatDate(candidate.statement.date)));
    if (distinct.size > 1) {
      facts.issues.push({
        reason: "legacy_note_conflicting_dates",
        details: `The note gives several ${kind === "ship" ? "ship dates" : "ETAs"}${first!.listingIndex === undefined ? "" : ` for ${first!.statement.vendor}`}: ${[...distinct].join(", ")}. They stayed in the note.`,
      });
      continue;
    }
    // A ship date supersedes an estimate, which stays in the note as history.
    if (kind === "eta" && shipped(first!.listingIndex)) continue;

    const date = first!.statement.date;
    if (first!.listingIndex === undefined) {
      if (kind === "ship") facts.shipDate = date;
      else facts.eta = date;
    } else {
      const dates = facts.listingDates.get(first!.listingIndex) ?? {};
      dates[kind] = date;
      facts.listingDates.set(first!.listingIndex, dates);
    }
    for (const candidate of group) replacements.set(candidate.lineIndex, candidate.statement.rest);
  }

  const remaining = lines
    .map((line, index) => replacements.get(index) ?? line)
    .filter((line, index) => line !== "" || !replacements.has(index))
    .join("\n")
    .trim();
  facts.notes = remaining || null;
  return facts;
}

const bulletLine = /^(?:[•·▪◦]\s*|[-*]\s+)(.*)$/;
const blankLine = /^\s*$/;

/**
 * Converts a legacy plain-text note to Markdown. Legacy notes are shown with
 * their line breaks, so lines become hard breaks and `•` lines become lists;
 * Markdown syntax in the text is escaped.
 */
export function legacyNoteToMarkdown(note: string) {
  const children: Array<BlockContent> = [];
  let paragraph: Paragraph | undefined;
  let list: List | undefined;
  for (const line of note.split(lineBreak)) {
    const bullet = bulletLine.exec(line)?.[1];
    if (bullet !== undefined) {
      paragraph = undefined;
      if (!list) {
        list = { type: "list", ordered: false, spread: false, children: [] };
        children.push(list);
      }
      list.children.push({
        type: "listItem",
        spread: false,
        children: [{ type: "paragraph", children: [{ type: "text", value: bullet.trim() }] }],
      });
    } else if (blankLine.test(line)) {
      paragraph = undefined;
      list = undefined;
    } else {
      list = undefined;
      const text: PhrasingContent = { type: "text", value: line.trim() };
      if (paragraph) paragraph.children.push({ type: "break" }, text);
      else {
        paragraph = { type: "paragraph", children: [text] };
        children.push(paragraph);
      }
    }
  }
  const root: Root = { type: "root", children };
  return toMarkdown(root, { bullet: "-" }).trim();
}
