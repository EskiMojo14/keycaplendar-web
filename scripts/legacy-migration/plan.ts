import * as crypto from "node:crypto";
import * as util from "node:util";

import { unsafeKeys } from "#/utils";
import type { Tables } from "#types/supabase";

import type { KeysetColour } from "./notes";
import type { ImportedKeyset, KeysetColumns, ListingColumns, ReviewIssue } from "./transform";

export type CurrentListing = ListingColumns & Pick<Tables<"listings">, "listing_id">;

export interface CurrentKeyset extends KeysetColumns {
  id: string;
  seed_color: string | null;
  designers: Array<string>;
  listings: Array<CurrentListing>;
  colours: Array<KeysetColour>;
}

export interface ListingChanges {
  insert: Array<ListingColumns>;
  update: Array<CurrentListing>;
  delete: Array<number>;
}

/**
 * Matches desired listings to existing ones by vendor, pairing repeated
 * vendors in order. Matching keeps listing IDs, so prices and review issues
 * attached to a listing survive an import.
 */
export function reconcileListings(
  existing: ReadonlyArray<CurrentListing>,
  desired: ReadonlyArray<ListingColumns>,
): ListingChanges {
  const available = new Map<string, Array<CurrentListing>>();
  for (const listing of existing.toSorted((a, b) => a.listing_id - b.listing_id)) {
    const listings = available.get(listing.vendor_name) ?? [];
    listings.push(listing);
    available.set(listing.vendor_name, listings);
  }

  const changes: ListingChanges = { insert: [], update: [], delete: [] };
  for (const listing of desired) {
    const match = available.get(listing.vendor_name)?.shift();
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

export interface KeysetWrite {
  keysetId: string;
  isNew: boolean;
  columns: KeysetColumns;
  /** The legacy thumbnail URL. */
  thumbnailSource: string;
  /**
   * Whether the thumbnail must be copied to storage, which also extracts its
   * seed colour. Until it is, `columns.thumbnail` is the legacy URL.
   */
  copyThumbnail: boolean;
  seedColor: string | null;
  designers: Array<string>;
  listings: ListingChanges;
  /** Colours to add; existing colours are never removed. */
  colours: Array<KeysetColour>;
  changedColumns: Array<keyof KeysetColumns>;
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
  generateId = generateShortId,
}: {
  imported: ReadonlyArray<ImportedKeyset>;
  current: ReadonlyMap<string, CurrentKeyset>;
  /** Keysets recorded as imported by an earlier run. */
  importedIds: ReadonlySet<string>;
  /** Whether a thumbnail URL is the stored copy of a legacy thumbnail. */
  isStoredCopy: (url: string, source: string) => boolean;
  generateId?: () => string;
}): KeysetPlan {
  const shortIds = new Map(Array.from(current.values(), (keyset) => [keyset.short_id, keyset.id]));
  const plan: KeysetPlan = { writes: [], unchanged: 0, issues: new Map() };

  for (const keyset of imported) {
    const keysetId = keyset.id;
    const existing = current.get(keysetId);
    const issues = [...keyset.issues];
    const columns = { ...keyset.columns };
    const thumbnailSource = keyset.columns.thumbnail;
    const thumbnailCopied =
      existing !== undefined && isStoredCopy(existing.thumbnail, thumbnailSource);
    if (thumbnailCopied) columns.thumbnail = existing.thumbnail;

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

    const listings = reconcileListings(existing?.listings ?? [], keyset.listings);
    const changedColumns = unsafeKeys(columns).filter(
      (column) => !existing || existing[column] !== columns[column],
    );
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
    if (
      existing &&
      importedIds.has(keysetId) &&
      thumbnailCopied &&
      !changedColumns.length &&
      !designersChanged &&
      !listingsChanged &&
      !colours.length
    ) {
      plan.unchanged++;
      continue;
    }

    plan.writes.push({
      keysetId,
      isNew: !existing,
      columns,
      thumbnailSource,
      copyThumbnail: !thumbnailCopied,
      seedColor: thumbnailCopied ? existing.seed_color : null,
      designers: keyset.designers,
      listings,
      colours,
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
