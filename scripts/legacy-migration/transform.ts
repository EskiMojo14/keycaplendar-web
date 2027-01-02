import * as util from "node:util";

import { conjunction } from "#/shared/lib/intl/lists";
import type { Enums, Tables } from "#types/supabase";

import type { ColourHexLookup } from "../colour-hex/lookup";
import type { LegacyKeyset, LegacyVendor, RejectedSource } from "./legacy-source";
import { extractNoteFacts, legacyNoteToMarkdown } from "./notes";
import { type KeysetColour, manufacturerColourSystem } from "./notes/colours";

type DatePrecision = Enums<"date_precision">;

/** The keyset columns the legacy site owns. Other columns are left as they are. */
export type KeysetColumns = Pick<
  Tables<"keysets">,
  | "created_at"
  | "updated_at"
  | "profile"
  | "colorway"
  | "revision"
  | "status_override"
  | "ic_date"
  | "gb_launch"
  | "gb_launch_precision"
  | "gb_end"
  | "thumbnail"
  | "square_thumbnail"
  | "details"
  | "notes"
  | "shipped"
  | "short_id"
  | "ship_date"
  | "ship_date_precision"
  | "eta"
  | "eta_precision"
  | "sculpt"
> & {
  /** The image the legacy site owns among the keyset's sales images, which may have others. */
  sales_graph: string | null;
  sales_graph_third_party: boolean | null;
};

export type ListingColumns = Pick<
  Tables<"listings">,
  "vendor_name" | "url" | "gb_end" | "ship_date" | "ship_date_precision" | "eta" | "eta_precision"
> & {
  /** Sorted region names, without repeats. */
  regions: Array<string>;
};

export interface ReviewIssue {
  reason: string;
  details: string;
}

/**
 * Combines issues with the same reason into one, joining their details, since
 * a subject can have only one issue for each reason.
 */
export function combineIssues(issues: ReadonlyArray<ReviewIssue>): Array<ReviewIssue> {
  const details = Map.groupBy(issues, (issue) => issue.reason);
  return Array.from(details, ([reason, sameReason]) => ({
    reason,
    details: sameReason.map((issue) => issue.details).join(" "),
  }));
}

export interface ImportedKeyset {
  /** The legacy ID, which the keyset keeps. */
  id: string;
  /** Column values, with the legacy thumbnail URL before it is copied to storage. */
  columns: KeysetColumns;
  designers: Array<string>;
  listings: Array<ListingColumns>;
  /**
   * The material the profile or colourway names, or `null` to leave the
   * keyset's material as it is.
   */
  material: string | null;
  /** Colours the note names, which the import adds but never removes. */
  colours: Array<KeysetColour>;
  /** Kit prices the note gives, which the import adds or updates but never removes. */
  prices: Array<KeysetPrice>;
  issues: Array<ReviewIssue>;
}

export interface KeysetPrice {
  /** The index of the keyset's listing the price belongs to, or `null` for none. */
  listing: number | null;
  name: string;
  /** The exact decimal amount. */
  amount: string;
  currency: string;
}

const isoDate = /^(\d{4})-(\d{2})-(\d{2})$/;

function isCalendarDate(value: string) {
  const match = isoDate.exec(value);
  if (!match) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function monthStart(year: string, month: number) {
  return `${year}-${String(month).padStart(2, "0")}-01`;
}

/**
 * Parses a legacy group-buy launch. The legacy site stored days, months as
 * `2026-07` and quarters as `Q3 2026`, with `gbMonth` marking month precision.
 * Returns `undefined` when the value cannot be read.
 */
export function parseLaunch(
  value: string,
  isMonth: boolean,
): { date: string | null; precision: DatePrecision } | undefined {
  const trimmed = value.trim();
  if (!trimmed) return { date: null, precision: "day" };

  const day = isoDate.exec(trimmed);
  if (day) {
    if (!isCalendarDate(trimmed)) return undefined;
    return isMonth
      ? { date: monthStart(day[1]!, Number(day[2])), precision: "month" }
      : { date: trimmed, precision: "day" };
  }

  const month = isoMonth.exec(trimmed);
  if (month) {
    const monthNumber = Number(month[2]);
    if (monthNumber < 1 || monthNumber > 12) return undefined;
    return { date: monthStart(month[1]!, monthNumber), precision: "month" };
  }

  const quarter = quarterOfYear.exec(trimmed);
  if (quarter) {
    return {
      date: monthStart(quarter[2]!, (Number(quarter[1]) - 1) * 3 + 1),
      precision: "quarter",
    };
  }

  return undefined;
}

const isoMonth = /^(\d{4})-(\d{2})$/;
const quarterOfYear = /^Q([1-4])\s+(\d{4})$/i;
const cancelledSuffix = /(?:\s*-\s*|\s+)cancel{1,2}ed$/i;
const cancellationMention = /cancel/i;
const revisionSuffix = /^(.*\S)\s+r(\d+)$/i;
// A leading R-number usually names a row, such as `R4 Accent Kits`.
const revisionMention = /\S\s+r\d+\b/i;

/**
 * Splits status and revision markers off a legacy colourway, such as
 * `Burgundy r2 - CANCELED`. Markers elsewhere in the name are left in place
 * and reported for review.
 */
export function parseColorway(value: string) {
  const issues: Array<ReviewIssue> = [];
  let colorway = value.trim();
  let cancelled = false;
  let revision: string | null = null;

  if (cancelledSuffix.test(colorway)) {
    cancelled = true;
    colorway = colorway.replace(cancelledSuffix, "").trim();
  } else if (cancellationMention.test(colorway)) {
    issues.push({
      reason: "legacy_cancellation_unclear",
      details: `The legacy colourway "${value}" mentions a cancellation that was not imported as a status.`,
    });
  }

  const revisionMatch = revisionSuffix.exec(colorway);
  if (revisionMatch) {
    colorway = revisionMatch[1]!;
    revision = `r${revisionMatch[2]!}`;
  } else if (revisionMention.test(colorway)) {
    issues.push({
      reason: "legacy_revision_in_colorway",
      details: `The legacy colourway "${value}" may mention a revision that was not imported.`,
    });
  }

  return { colorway, cancelled, revision, issues };
}

/** The legacy site stored a 480 × 270 crop of each image under `thumbs/`. */
export function thumbnailUrl(image: string) {
  return image.replace("/o/keysets%2F", "/o/thumbs%2F");
}

/** The legacy site stored a 320 × 320 crop of each image under `image-list/`. */
export function squareThumbnailUrl(image: string) {
  return image.replace("/o/keysets%2F", "/o/image-list%2F");
}

function parseRegions(region: string) {
  return region
    .split(",")
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

function mapListing(vendor: LegacyVendor, issues: Array<ReviewIssue>): ListingColumns {
  const endDate = vendor.endDate?.trim() ?? "";
  const validEnd = endDate !== "" && isCalendarDate(endDate);
  if (endDate !== "" && !validEnd) {
    issues.push({
      reason: "legacy_invalid_date",
      details: `${vendor.name}'s legacy end date "${endDate}" could not be read.`,
    });
  }
  return {
    vendor_name: vendor.name.trim(),
    url: vendor.storeLink.trim() || null,
    regions: parseRegions(vendor.region),
    gb_end: validEnd ? endDate : null,
    ship_date: null,
    ship_date_precision: null,
    eta: null,
    eta_precision: null,
  };
}

export type MappedKeyset =
  | { success: true; keyset: ImportedKeyset }
  | { success: false; rejected: RejectedSource };

/**
 * Maps one legacy keyset to the new schema. Names are not yet matched against
 * existing records; see {@link matchNames}.
 */
export function mapLegacyKeyset(legacy: LegacyKeyset): MappedKeyset {
  const reject = (reason: string): MappedKeyset => ({
    success: false,
    rejected: { legacyId: legacy.id, reason },
  });

  const issues: Array<ReviewIssue> = [];
  const { colorway, cancelled, revision, issues: colorwayIssues } = parseColorway(legacy.colorway);
  issues.push(...colorwayIssues);

  const profile = legacy.profile.trim();
  const designers = [...new Set(legacy.designer.map((name) => name.trim()).filter(Boolean))];
  const icDate = legacy.icDate.trim();
  if (!colorway) return reject("The colourway is empty.");
  if (!profile) return reject("The profile is empty.");
  if (!designers.length) return reject("There is no designer.");
  if (!isCalendarDate(icDate)) return reject(`The IC date "${legacy.icDate}" could not be read.`);
  if (!legacy.image.trim()) return reject("There is no image.");
  if (!legacy.alias.trim()) return reject("The alias is empty.");

  let launch = parseLaunch(legacy.gbLaunch, legacy.gbMonth);
  if (!launch) {
    issues.push({
      reason: "legacy_invalid_date",
      details: `The legacy group-buy launch "${legacy.gbLaunch}" could not be read.`,
    });
    launch = { date: null, precision: "day" };
  }

  let gbEnd: string | null = legacy.gbEnd.trim() || null;
  if (gbEnd && !isCalendarDate(gbEnd)) {
    issues.push({
      reason: "legacy_invalid_date",
      details: `The legacy group-buy end "${legacy.gbEnd}" could not be read.`,
    });
    gbEnd = null;
  }
  if (gbEnd && launch.date && gbEnd < launch.date) {
    issues.push({
      reason: "legacy_dates_out_of_order",
      details: `The legacy group-buy end ${gbEnd} is before its launch ${launch.date}, so the end was not imported.`,
    });
    gbEnd = null;
  }

  const salesGraph = legacy.sales.img.trim() || null;

  return {
    success: true,
    keyset: {
      id: legacy.id,
      columns: {
        created_at: legacy.createdAt,
        updated_at: legacy.updatedAt,
        profile,
        colorway,
        revision,
        status_override: cancelled ? "canceled" : null,
        ic_date: icDate,
        gb_launch: launch.date,
        gb_launch_precision: launch.precision,
        gb_end: gbEnd,
        thumbnail: thumbnailUrl(legacy.image.trim()),
        square_thumbnail: squareThumbnailUrl(legacy.image.trim()),
        details: legacy.details.trim(),
        sales_graph: salesGraph,
        sales_graph_third_party: salesGraph ? legacy.sales.thirdParty : null,
        notes: legacy.notes.trim() || null,
        shipped: legacy.shipped,
        short_id: legacy.alias.trim(),
        ship_date: null,
        ship_date_precision: null,
        eta: null,
        eta_precision: null,
        sculpt: null,
      },
      designers,
      listings: legacy.vendors.map((vendor) => mapListing(vendor, issues)),
      material: null,
      colours: [],
      prices: [],
      issues,
    },
  };
}

/** Compares names loosely, ignoring case, spacing and punctuation. */
export function nameKey(name: string) {
  const key = name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
  return key || name.trim().toLowerCase();
}

export interface NameMatches {
  /** The record name to use for a legacy spelling. */
  resolve(name: string): string;
  /** Names used by the legacy data that do not exist yet. */
  created: Array<string>;
  /** Other legacy spellings merged into each name, for names with more than one. */
  variants: Map<string, Array<string>>;
}

/**
 * Matches legacy spellings to existing records. An existing record wins;
 * otherwise the most common legacy spelling does, then the first by
 * character code, which puts capitalised spellings first.
 */
export function matchNames({
  existing,
  used,
}: {
  existing: Iterable<string>;
  used: Iterable<string>;
}): NameMatches {
  const existingNames = new Set(existing);
  const existingByKey = new Map<string, string>();
  for (const name of [...existingNames].toSorted()) {
    if (!existingByKey.has(nameKey(name))) existingByKey.set(nameKey(name), name);
  }

  const counts = new Map<string, Map<string, number>>();
  for (const name of used) {
    const spellings = counts.get(nameKey(name)) ?? new Map<string, number>();
    spellings.set(name, (spellings.get(name) ?? 0) + 1);
    counts.set(nameKey(name), spellings);
  }

  const canonical = new Map<string, string>();
  const created: Array<string> = [];
  const variants = new Map<string, Array<string>>();
  for (const [key, spellings] of counts) {
    const chosen =
      existingByKey.get(key) ??
      [...spellings].toSorted(
        ([a, countA], [b, countB]) => countB - countA || (a < b ? -1 : 1),
      )[0]![0];
    canonical.set(key, chosen);
    if (!existingNames.has(chosen)) created.push(chosen);
    const others = [...spellings.keys()].filter(
      (name) => name !== chosen && !existingNames.has(name),
    );
    if (others.length) variants.set(chosen, others.toSorted());
  }

  return {
    resolve: (name) => (existingNames.has(name) ? name : (canonical.get(nameKey(name)) ?? name)),
    created: created.toSorted(),
    variants,
  };
}

/** Other spellings of regions, which the regions migration also corrects. */
const regionSpellings = new Map([
  [nameKey("New Zeland"), "New Zealand"],
  [nameKey("Turkey"), "Türkiye"],
  [nameKey("Turkiye"), "Türkiye"],
]);

/** Known regions by the key of each name and of its other spellings. */
function knownRegions(regions: Iterable<string>) {
  const byKey = new Map(Array.from(regions, (name) => [nameKey(name), name]));
  for (const [key, name] of regionSpellings) {
    const known = byKey.get(nameKey(name));
    if (known !== undefined && !byKey.has(key)) byKey.set(key, known);
  }
  return byKey;
}

/**
 * Replaces each listing's legacy regions with the known regions they match. A
 * region that matches none is left out and raises an issue, rather than being
 * added, since it may be a misspelling. Returns the names left out, and every
 * region each listing named, including those, for comparing listings.
 */
function matchListingRegions(keyset: ImportedKeyset, knownByKey: ReadonlyMap<string, string>) {
  const unknown: Array<string> = [];
  const unknownByKey = new Map<string, string>();
  const named: Array<Array<string>> = [];
  for (const listing of keyset.listings) {
    const matched = new Set<string>();
    const unmatched = new Set<string>();
    for (const region of listing.regions) {
      const key = nameKey(region);
      const known = knownByKey.get(key);
      if (known !== undefined) {
        matched.add(known);
        continue;
      }
      const spelling = unknownByKey.get(key) ?? region;
      unknownByKey.set(key, spelling);
      unmatched.add(spelling);
      unknown.push(region);
      keyset.issues.push({
        reason: "legacy_unknown_region",
        details: `${listing.vendor_name}'s legacy region "${region}" is not a known region, so it was not imported. Add it to the regions, or correct the legacy listing.`,
      });
    }
    listing.regions = [...matched].toSorted();
    named.push([...matched, ...unmatched].toSorted());
  }
  return { unknown, named };
}

/** Other spellings of catalogue materials, by lower-case spelling. */
const materialSpellings = new Map([["aluminum", "Aluminium"]]);

/**
 * Matches a catalogue material, or another spelling of one, at the end or
 * start of a name, ignoring case.
 */
function materialPattern(materials: Iterable<string>) {
  const byKey = new Map(Array.from(materials, (name) => [name.toLowerCase(), name]));
  for (const [spelling, name] of materialSpellings) {
    if (byKey.has(name.toLowerCase())) byKey.set(spelling, name);
  }
  if (!byKey.size) return undefined;
  const alternatives = [...byKey.keys()]
    .toSorted((a, b) => b.length - a.length)
    .map((spelling) => RegExp.escape(spelling))
    .join("|");
  const suffix = new RegExp(`^(?<rest>.*\\S)\\s+(?<material>${alternatives})$`, "i");
  const prefix = new RegExp(`^(?<material>${alternatives})\\s+(?<rest>\\S.*)$`, "i");
  return {
    /** Splits a material off the end of a name. */
    suffix: (name: string) => split(suffix.exec(name)),
    /** Splits a material off the end or start of a name. */
    either: (name: string) => split(suffix.exec(name) ?? prefix.exec(name)),
  };

  function split(match: RegExpExecArray | null) {
    const { rest, material } = match?.groups ?? {};
    if (rest === undefined || material === undefined) return undefined;
    return { rest, material: byKey.get(material.toLowerCase())! };
  }
}

/** Legacy profiles that are another profile with a sculpt or material. */
const profileVariants = new Map<string, { profile: string; sculpt?: string; material?: string }>([
  [nameKey("SA-R3"), { profile: "SA", sculpt: "3-3-3-3-3-3" }],
  [nameKey("SA-P"), { profile: "SA", material: "PBT" }],
]);

export interface ProfileDetails {
  /** The profile without a variant or trailing material. */
  profile: string;
  /** The colourway without a leading or trailing material. */
  colorway: string;
  material: string | null;
  sculpt: string | null;
  issues: Array<ReviewIssue>;
}

/**
 * Reads the details a legacy profile and colourway give besides their names.
 * A known variant, such as `SA-R3` or `SA-P`, becomes its profile with a
 * sculpt or material. A catalogue material is split off the end of a profile,
 * such as `MT3 ABS`, and off the start or end of a colourway, such as
 * `PBT Foo` or `Bar PBT`. A colourway naming a different material from its
 * profile is left as it is, for review.
 */
export function readProfileDetails({
  profile,
  colorway,
  materials,
}: {
  profile: string;
  colorway: string;
  materials: Iterable<string>;
}): ProfileDetails {
  const result: ProfileDetails = { profile, colorway, material: null, sculpt: null, issues: [] };
  const pattern = materialPattern(materials);

  const variant = profileVariants.get(nameKey(profile));
  const fromProfile = variant ? undefined : pattern?.suffix(profile);
  if (variant) {
    result.profile = variant.profile;
    result.sculpt = variant.sculpt ?? null;
    result.material = variant.material ?? null;
  } else if (fromProfile) {
    result.profile = fromProfile.rest;
    result.material = fromProfile.material;
  }

  const fromColorway = pattern?.either(colorway);
  if (!fromColorway) return result;
  if (result.material !== null && result.material !== fromColorway.material) {
    result.issues.push({
      reason: "legacy_material_conflict",
      details: `The legacy profile "${profile}" names ${result.material}, but the colourway "${colorway}" names ${fromColorway.material}, so the colourway was imported as it is.`,
    });
    return result;
  }
  result.colorway = fromColorway.rest;
  result.material = fromColorway.material;
  return result;
}

export interface ProfileDefaults {
  manufacturer: string | null;
  material: string | null;
}

export interface ExistingCatalogue {
  profiles: Iterable<string>;
  /** Defaults of existing profiles, by name. */
  profileDefaults: ReadonlyMap<string, ProfileDefaults>;
  materials: Iterable<string>;
  designers: Iterable<string>;
  vendors: Iterable<string>;
  regions: Iterable<string>;
  /** Colour codes by system. */
  colours: ReadonlyMap<string, ReadonlySet<string>>;
}

export interface TransformResult {
  keysets: Array<ImportedKeyset>;
  rejected: Array<RejectedSource>;
  profiles: NameMatches;
  designers: NameMatches;
  vendors: NameMatches;
  /** Base vendors that regional legacy vendor names were merged into, by regional name. */
  regionalVendors: Map<string, string>;
  /** Legacy regions that match no known region, with how many listings use each. */
  unknownRegions: Map<string, number>;
  /** Colour codes the notes use that are not in the catalogue yet. */
  colours: Array<KeysetColour>;
}

/**
 * Moves facts the note states into their columns, leaving the rest of the
 * note. A note names a listing by any legacy vendor name it came from.
 */
function applyNoteFacts(
  keyset: ImportedKeyset,
  existing: ExistingCatalogue,
  legacyVendorNames: ReadonlyArray<ReadonlyArray<string>>,
) {
  const defaults = existing.profileDefaults.get(keyset.columns.profile);
  const facts = extractNoteFacts({
    notes: keyset.columns.notes,
    vendorKeys: legacyVendorNames.map((names) => names.map(nameKey)),
    colourCatalogue: existing.colours,
    defaultColourSystem: manufacturerColourSystem({
      manufacturer: defaults?.manufacturer ?? null,
      material: keyset.material ?? defaults?.material ?? null,
    }),
    colorway: keyset.columns.colorway,
    nameKey,
  });
  keyset.columns.notes = facts.notes === null ? null : legacyNoteToMarkdown(facts.notes);
  keyset.columns.sculpt = facts.sculpt ?? keyset.columns.sculpt;
  keyset.columns.ship_date = facts.shipDate?.date ?? null;
  keyset.columns.ship_date_precision = facts.shipDate?.precision ?? null;
  keyset.columns.eta = facts.eta?.date ?? null;
  keyset.columns.eta_precision = facts.eta?.precision ?? null;
  for (const [index, dates] of facts.listingDates) {
    const listing = keyset.listings[index]!;
    listing.ship_date = dates.ship?.date ?? null;
    listing.ship_date_precision = dates.ship?.precision ?? null;
    listing.eta = dates.eta?.date ?? null;
    listing.eta_precision = dates.eta?.precision ?? null;
  }
  keyset.colours = facts.colours;
  keyset.prices = facts.prices.map(({ listingIndex, ...price }) => ({
    listing: listingIndex ?? null,
    ...price,
  }));
  keyset.issues.push(...facts.issues);
}

/**
 * The catalogue's colour codes, with those a colour chart lists, which are
 * stock colours and so need no review.
 */
function knownColours(
  catalogue: ReadonlyMap<string, ReadonlySet<string>>,
  colourHexLookup: ColourHexLookup | undefined,
): ReadonlyMap<string, ReadonlySet<string>> {
  if (!colourHexLookup) return catalogue;
  return new Map(
    Array.from(catalogue, ([system, codes]) => [
      system,
      codes.union(new Set(Object.keys(colourHexLookup[system] ?? {}))),
    ]),
  );
}

/** A legacy vendor name ending in a country code, such as `zFrontier (CN)`. */
const regionalVendorName = /^(?<base>.*\S)\s*\((?<country>[A-Z]{2})\)$/;

/**
 * The legacy site allowed one listing per vendor, so a vendor's other regions
 * were listed under names such as `zFrontier (CN)`. Maps each such name to its
 * base vendor's name, when the base is also used or already exists.
 */
export function regionalVendorBases({
  used,
  existing,
}: {
  used: ReadonlySet<string>;
  existing: Iterable<string>;
}) {
  const known = new Set(Array.from(used, nameKey)).union(new Set(Array.from(existing, nameKey)));
  const bases = new Map<string, string>();
  for (const name of used) {
    const base = regionalVendorName.exec(name)?.groups?.base;
    if (base !== undefined && known.has(nameKey(base))) bases.set(name, base);
  }
  return bases;
}

/**
 * Combines a keyset's listings for one vendor that name the same regions and
 * URL, which merging regional vendor names can produce, keeping the base
 * vendor's listing. Unknown regions count, so listings that differ only in
 * those stay separate. Returns the legacy vendor names each remaining listing came
 * from, and raises an issue for listings of one vendor that still share a
 * region.
 */
function combineVendorListings({
  keyset,
  legacyVendorNames,
  namedRegions,
  isRegional,
}: {
  keyset: ImportedKeyset;
  /** The legacy vendor name of each listing, in listing order. */
  legacyVendorNames: ReadonlyArray<string>;
  /** The regions each listing named, including unknown ones, in listing order. */
  namedRegions: ReadonlyArray<ReadonlyArray<string>>;
  isRegional: (legacyName: string) => boolean;
}): Array<Array<string>> {
  const listings: Array<ListingColumns> = [];
  const names: Array<Array<string>> = [];
  const regions: Array<ReadonlyArray<string>> = [];
  for (const [index, listing] of keyset.listings.entries()) {
    const named = namedRegions[index]!;
    const same = listings.findIndex(
      (kept, keptIndex) =>
        kept.vendor_name === listing.vendor_name &&
        kept.url === listing.url &&
        util.isDeepStrictEqual(regions[keptIndex], named),
    );
    const name = legacyVendorNames[index]!;
    if (same === -1) {
      listings.push(listing);
      names.push([name]);
      regions.push(named);
    } else if (isRegional(names[same]![0]!) && !isRegional(name)) {
      listings[same] = listing;
      names[same]!.unshift(name);
    } else names[same]!.push(name);
  }
  keyset.listings = listings;

  for (const [index, listing] of listings.entries()) {
    for (const [otherIndex, other] of listings.entries()) {
      if (otherIndex <= index || other.vendor_name !== listing.vendor_name) continue;
      const named = regions[index]!;
      const otherNamed = regions[otherIndex]!;
      const shared = named.filter((region) => otherNamed.includes(region));
      if (!shared.length && (named.length || otherNamed.length)) continue;
      const from = conjunction.format(
        [...names[index]!, ...names[otherIndex]!].map((name) => `"${name}"`),
      );
      keyset.issues.push({
        reason: "legacy_listing_regions_shared",
        details: shared.length
          ? `The ${listing.vendor_name} listings from ${from} share ${shared.join(", ")}.`
          : `The ${listing.vendor_name} listings from ${from} both have no region.`,
      });
    }
  }
  return names;
}

/**
 * Maps every legacy keyset and matches its names against existing records.
 * Colour codes the lookup knows are still added to the catalogue, but raise no
 * review issue.
 */
export function transformLegacyKeysets(
  legacy: ReadonlyArray<LegacyKeyset>,
  existing: ExistingCatalogue,
  { colourHexLookup }: { colourHexLookup?: ColourHexLookup } = {},
): TransformResult {
  const keysets: Array<ImportedKeyset> = [];
  const rejected: Array<RejectedSource> = [];
  for (const source of legacy) {
    const mapped = mapLegacyKeyset(source);
    if (mapped.success) keysets.push(mapped.keyset);
    else rejected.push(mapped.rejected);
  }

  for (const keyset of keysets) {
    const details = readProfileDetails({
      profile: keyset.columns.profile,
      colorway: keyset.columns.colorway,
      materials: existing.materials,
    });
    keyset.columns.profile = details.profile;
    keyset.columns.colorway = details.colorway;
    keyset.columns.sculpt = details.sculpt;
    keyset.material = details.material;
    keyset.issues.push(...details.issues);
  }

  const profiles = matchNames({
    existing: existing.profiles,
    used: keysets.map((keyset) => keyset.columns.profile),
  });
  const designers = matchNames({
    existing: existing.designers,
    used: keysets.flatMap((keyset) => keyset.designers),
  });
  const legacyVendorNames = new Map(
    keysets.map((keyset) => [keyset, keyset.listings.map((listing) => listing.vendor_name)]),
  );
  const regionalBases = regionalVendorBases({
    used: new Set(
      keysets.flatMap((keyset) => keyset.listings.map((listing) => listing.vendor_name)),
    ),
    existing: existing.vendors,
  });
  for (const listing of keysets.flatMap((keyset) => keyset.listings))
    listing.vendor_name = regionalBases.get(listing.vendor_name) ?? listing.vendor_name;
  const vendors = matchNames({
    existing: existing.vendors,
    used: keysets.flatMap((keyset) => keyset.listings.map((listing) => listing.vendor_name)),
  });

  const regionsByKey = knownRegions(existing.regions);
  const unknownRegions = new Map<string, number>();
  const colourCatalogue = knownColours(existing.colours, colourHexLookup);
  for (const keyset of keysets) {
    keyset.columns.profile = profiles.resolve(keyset.columns.profile);
    keyset.designers = [...new Set(keyset.designers.map((name) => designers.resolve(name)))];
    for (const listing of keyset.listings)
      listing.vendor_name = vendors.resolve(listing.vendor_name);
    const { unknown, named } = matchListingRegions(keyset, regionsByKey);
    for (const region of unknown) unknownRegions.set(region, (unknownRegions.get(region) ?? 0) + 1);
    const listingNames = combineVendorListings({
      keyset,
      legacyVendorNames: legacyVendorNames.get(keyset)!,
      namedRegions: named,
      isRegional: (name) => regionalBases.has(name),
    });
    applyNoteFacts(keyset, { ...existing, colours: colourCatalogue }, listingNames);
  }

  const colours = new Map<string, KeysetColour>();
  for (const colour of keysets.flatMap((keyset) => keyset.colours)) {
    if (!existing.colours.get(colour.system_name)?.has(colour.color_code))
      colours.set(`${colour.system_name}\0${colour.color_code}`, colour);
  }

  const regionalVendors = new Map(
    Array.from(regionalBases, ([name, base]) => [name, vendors.resolve(base)]),
  );
  return {
    keysets,
    rejected,
    profiles,
    designers,
    vendors,
    regionalVendors,
    unknownRegions,
    colours: [...colours.values()],
  };
}
