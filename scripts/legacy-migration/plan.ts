import * as crypto from "node:crypto";
import * as util from "node:util";

import type { KeysetImageKind } from "#/routes/_signed-in/manage/keysets/-image-paths";
import { unsafeKeys } from "#/utils";
import type { Tables } from "#types/supabase";

import type { KeysetColour } from "./notes/colours";
import {
  type ImportedKeyset,
  type KeysetColumns,
  type KeysetPrice,
  type ListingColumns,
  nameKey,
  type ReviewIssue,
} from "./transform";

export type CurrentListing = ListingColumns & Pick<Tables<"listings">, "listing_id">;

export type CurrentPrice = Omit<KeysetPrice, "listing"> & Pick<Tables<"kit_prices">, "listing_id">;

export type CurrentSalesImage = Pick<Tables<"sales_images">, "id" | "url" | "third_party">;

export interface CurrentKeyset extends Omit<
  KeysetColumns,
  "sales_graph" | "sales_graph_third_party"
> {
  id: string;
  sales_images: Array<CurrentSalesImage>;
  /** The sales image recorded as the legacy one by an earlier run. */
  sales_image_id: number | null;
  seed_color: string | null;
  material: string | null;
  designers: Array<string>;
  listings: Array<CurrentListing>;
  colours: Array<KeysetColour>;
  prices: Array<CurrentPrice>;
}

export interface ListingChanges {
  insert: Array<ListingColumns>;
  update: Array<CurrentListing>;
  delete: Array<number>;
  /**
   * The existing listing each desired listing matched, in listing order, or
   * `null` for one to insert.
   */
  ids: Array<number | null>;
}

/**
 * Matches desired listings to existing ones by vendor, treating a listing of a
 * regional vendor as one of its base vendor. A vendor with several listings
 * pairs them by URL and regions, then in order. Matching keeps listing IDs, so
 * prices and review issues attached to a listing survive an import, including
 * one moving from a regional vendor to its base vendor.
 */
export function reconcileListings({
  existing,
  desired,
  baseVendor = (name) => name,
}: {
  existing: ReadonlyArray<CurrentListing>;
  desired: ReadonlyArray<ListingColumns>;
  /** The vendor a stored vendor name is merged into, or the name itself. */
  baseVendor?: (name: string) => string;
}): ListingChanges {
  const available = new Map<string, Array<CurrentListing>>();
  for (const listing of existing.toSorted((a, b) => a.listing_id - b.listing_id)) {
    const vendor = baseVendor(listing.vendor_name);
    const listings = available.get(vendor) ?? [];
    listings.push(listing);
    available.set(vendor, listings);
  }

  const changes: ListingChanges = { insert: [], update: [], delete: [], ids: [] };
  const matchOrder = [
    (match: CurrentListing, listing: ListingColumns) =>
      match.url === listing.url && util.isDeepStrictEqual(match.regions, listing.regions),
    (match: CurrentListing, listing: ListingColumns) => match.url === listing.url,
    () => true,
  ];
  for (const listing of desired) {
    const candidates = available.get(listing.vendor_name) ?? [];
    const index = matchOrder
      .map((matches) => candidates.findIndex((match) => matches(match, listing)))
      .find((found) => found !== -1);
    const match = index === undefined ? undefined : candidates.splice(index, 1)[0];
    changes.ids.push(match?.listing_id ?? null);
    if (!match) {
      changes.insert.push(listing);
    } else if (
      unsafeKeys(listing).some((column) => !util.isDeepStrictEqual(match[column], listing[column]))
    ) {
      changes.update.push({ ...listing, listing_id: match.listing_id });
    }
  }
  for (const listings of available.values()) {
    changes.delete.push(...listings.map((listing) => listing.listing_id));
  }
  return changes;
}

/** The keyset images the legacy site owns, with their storage kinds. */
export const imageColumns = {
  thumbnail: "thumbnail",
  square_thumbnail: "squareThumbnail",
  sales_graph: "salesGraph",
} as const satisfies Partial<Record<keyof KeysetColumns, KeysetImageKind>>;

export type ImageColumn = keyof typeof imageColumns;

/**
 * Finds the sales image that holds a keyset's legacy one. Without a recorded image, such as when an
 * editor has deleted it and added it again, one with the legacy URL or its stored copy is used. A
 * keyset's first import also takes its only image, as catalogue seeds add theirs without a record.
 */
function findLegacySalesImage({
  keyset,
  source,
  isImported,
  isStoredCopy,
}: {
  keyset: Pick<CurrentKeyset, "sales_images" | "sales_image_id">;
  /** The legacy sales graph's URL. */
  source: string | null;
  isImported: boolean;
  isStoredCopy: (url: string, source: string, kind: KeysetImageKind) => boolean;
}) {
  const images = keyset.sales_images;
  const recorded = images.find((image) => image.id === keyset.sales_image_id);
  if (recorded || source === null) return recorded;
  const match = images.find(
    ({ url }) => url === source || isStoredCopy(url, source, imageColumns.sales_graph),
  );
  return match ?? (!isImported && images.length === 1 ? images[0] : undefined);
}

export interface KeysetWrite {
  keysetId: string;
  isNew: boolean;
  columns: KeysetColumns;
  /** The stored sales image to replace with the legacy one, or `null` to add another. */
  salesImage: CurrentSalesImage | null;
  /**
   * Legacy image URLs still to be copied to storage, by column. Until an image
   * is copied, its column holds the legacy URL, or its existing copy if that is
   * only being replaced by one in the current format.
   */
  imageSources: Partial<Record<ImageColumn, string>>;
  /** The seed colour to keep, or `null` to use the one extracted from a copied thumbnail. */
  seedColor: string | null;
  designers: Array<string>;
  listings: ListingChanges;
  /** The material to set, or `null` to leave the keyset's material as it is. */
  material: string | null;
  /** Colours to add; existing colours are never removed. */
  colours: Array<KeysetColour>;
  /** Prices to add or update; existing prices are never removed. */
  prices: Array<KeysetPrice>;
  changedColumns: Array<keyof KeysetColumns | "material">;
}

export interface KeysetPlan {
  writes: Array<KeysetWrite>;
  unchanged: number;
  /** Review issues by keyset ID, including those raised while planning. */
  issues: Map<string, Array<ReviewIssue>>;
}

function generateShortId() {
  return crypto.randomBytes(8).toString("hex");
}

/** Plans the writes that make the database match the imported keysets. */
export function planKeysetWrites({
  imported,
  current,
  importedIds,
  isStoredCopy,
  isCurrentCopy = () => true,
  regionalVendors = new Map(),
  generateId = generateShortId,
}: {
  imported: ReadonlyArray<ImportedKeyset>;
  current: ReadonlyMap<string, CurrentKeyset>;
  /** Regional vendor names merged into their base vendor, by regional name. */
  regionalVendors?: ReadonlyMap<string, string>;
  /** Keysets recorded as imported by an earlier run. */
  importedIds: ReadonlySet<string>;
  /** Whether an image URL is the stored copy of a legacy image of that kind. */
  isStoredCopy: (url: string, source: string, kind: KeysetImageKind) => boolean;
  /** Whether a stored copy is encoded as new copies are, rather than needing another copy. */
  isCurrentCopy?: (url: string, source: string, kind: KeysetImageKind) => boolean;
  generateId?: () => string;
}): KeysetPlan {
  const shortIds = new Map(Array.from(current.values(), (keyset) => [keyset.short_id, keyset.id]));
  const plan: KeysetPlan = { writes: [], unchanged: 0, issues: new Map() };
  const regionalBases = new Map(
    Array.from(regionalVendors, ([name, base]) => [nameKey(name), base]),
  );
  const baseVendor = (name: string) => regionalBases.get(nameKey(name)) ?? name;

  for (const keyset of imported) {
    const keysetId = keyset.id;
    const found = current.get(keysetId);
    const salesImage =
      (found &&
        findLegacySalesImage({
          keyset: found,
          source: keyset.columns.sales_graph,
          isImported: importedIds.has(keysetId),
          isStoredCopy,
        })) ??
      null;
    const existing = found && {
      ...found,
      sales_graph: salesImage?.url ?? null,
      sales_graph_third_party: salesImage?.third_party ?? null,
    };
    const issues = [...keyset.issues];
    const columns = { ...keyset.columns };
    const imageSources: KeysetWrite["imageSources"] = {};
    for (const column of unsafeKeys(imageColumns)) {
      const source = keyset.columns[column];
      if (source === null) continue;
      const url = existing?.[column];
      if (url != null && isStoredCopy(url, source, imageColumns[column])) {
        columns[column] = url;
        if (!isCurrentCopy(url, source, imageColumns[column])) imageSources[column] = source;
      } else imageSources[column] = source;
    }
    // An editor may have picked the seed colour, so another copy of the same thumbnail keeps it.
    const newThumbnail = imageSources.thumbnail === columns.thumbnail;
    const imagesCopied = !Object.keys(imageSources).length;

    const shortIdOwner = shortIds.get(columns.short_id);
    if (shortIdOwner !== undefined && shortIdOwner !== keysetId) {
      issues.push({
        reason: "legacy_short_id_conflict",
        details: `The legacy alias "${columns.short_id}" is already used by keyset ${shortIdOwner}, so it was not imported.`,
      });
      columns.short_id = existing?.short_id ?? generateId();
    }
    shortIds.set(columns.short_id, keysetId);
    if (issues.length) plan.issues.set(keysetId, issues);

    const listings = reconcileListings({
      existing: existing?.listings ?? [],
      desired: keyset.listings,
      baseVendor,
    });
    const changedColumns: KeysetWrite["changedColumns"] = unsafeKeys(columns).filter(
      (column) => !existing || existing[column] !== columns[column],
    );
    if (keyset.material !== null && existing?.material !== keyset.material) {
      changedColumns.push("material");
    }
    const designersChanged =
      !existing ||
      !util.isDeepStrictEqual(existing.designers.toSorted(), keyset.designers.toSorted());
    const listingsChanged =
      listings.insert.length + listings.update.length + listings.delete.length > 0;
    const colours = keyset.colours.filter(
      (colour) =>
        !existing?.colours.some(
          (assigned) =>
            assigned.system_name === colour.system_name &&
            assigned.color_code === colour.color_code,
        ),
    );
    const prices = keyset.prices.filter(
      (price) =>
        // A price of a listing to insert is new, even if it matches a stored keyset price.
        (price.listing !== null && listings.ids[price.listing] === null) ||
        !existing?.prices.some(
          (stored) =>
            stored.listing_id === (price.listing === null ? null : listings.ids[price.listing]) &&
            stored.name === price.name &&
            stored.currency === price.currency &&
            Number(stored.amount) === Number(price.amount),
        ),
    );
    if (
      existing &&
      importedIds.has(keysetId) &&
      imagesCopied &&
      existing.sales_image_id === (salesImage?.id ?? null) &&
      !changedColumns.length &&
      !designersChanged &&
      !listingsChanged &&
      !colours.length &&
      !prices.length
    ) {
      plan.unchanged++;
      continue;
    }

    plan.writes.push({
      keysetId,
      isNew: !existing,
      columns,
      salesImage,
      imageSources,
      seedColor: newThumbnail ? null : (existing?.seed_color ?? null),
      designers: keyset.designers,
      listings,
      material: keyset.material,
      colours,
      prices,
      changedColumns,
    });
  }

  return plan;
}

/**
 * Keysets imported before whose legacy source no longer exists. A source that
 * still exists but was rejected this time keeps its keyset.
 */
export function planDeletions({
  importedIds,
  sourceIds,
}: {
  importedIds: ReadonlySet<string>;
  sourceIds: ReadonlySet<string>;
}) {
  return [...importedIds].filter((id) => !sourceIds.has(id));
}

/**
 * Profiles that keysets move away from and none will use once the writes and
 * deletions are applied, such as `MT3 ABS` after its keysets move to `MT3`.
 * Profiles emptied only by deletions keep their settings, and profiles that no
 * keyset used before are left, since an editor may have just added them.
 */
export function planEmptiedProfiles({
  current,
  writes,
  deletions,
}: {
  current: ReadonlyMap<string, Pick<CurrentKeyset, "profile">>;
  writes: ReadonlyArray<Pick<KeysetWrite, "keysetId" | "columns">>;
  deletions: ReadonlyArray<string>;
}) {
  const after = new Map(Array.from(current, ([id, keyset]) => [id, keyset.profile]));
  for (const id of deletions) after.delete(id);
  const vacated = new Set<string>();
  for (const write of writes) {
    const before = current.get(write.keysetId)?.profile;
    if (before !== undefined && before !== write.columns.profile) vacated.add(before);
    after.set(write.keysetId, write.columns.profile);
  }
  const used = new Set(after.values());
  return [...vacated].filter((profile) => !used.has(profile)).toSorted();
}
