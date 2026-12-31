import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

export const title = "Review";
export const description = "Work through catalogue data that needs a manual check.";
export const subjectsLabel = "Items to review";
export const refreshError = "Couldn't refresh the review queue.";
export const retry = "Retry";

export const emptyQueue = {
  title: "Nothing to review",
  supporting: "Everything carried over cleanly. Time for a cup of tea.",
};

export const noMatches = {
  title: "Nothing of this type",
  supporting: "Try another filter.",
};

export const typeFilters = {
  label: "Filter by type",
  types: {
    keyset: "Keysets",
    vendor: "Vendors",
    designer: "Designers",
  },
};

export const subjectResolved = {
  title: "Nothing to review here",
  supporting: "It may already have been resolved.",
};

export const noSelection = {
  title: "Choose something to review",
  supporting: "Pick an item from the list to see what needs checking.",
};

export const subjectKinds = {
  keyset: "Keyset",
  vendor: "Vendor",
  designer: "Designer",
};

export const edit = {
  keyset: "Edit keyset",
  vendor: "Open vendors",
  designer: "Open designers",
};

export const dismiss = {
  action: "Dismiss",
  label: (reasonLabel: string) => `Dismiss ${reasonLabel}`,
  all: "Dismiss all",
  done: (count: number) => pluralise`${integer.format(count)} ${[count, "issue"]} dismissed.`,
  undo: "Undo",
  error: (count: number) => pluralise`Couldn't dismiss the ${[count, "issue"]}.`,
  restoreError: (count: number) => pluralise`Couldn't restore the ${[count, "issue"]}.`,
};

export function issueCount(count: number) {
  return pluralise`${integer.format(count)} ${[count, "issue"]}`;
}

export function thumbnailAlt(name: string) {
  return `${name} thumbnail`;
}

export function unavailableThumbnail(name: string) {
  return `${name} thumbnail unavailable`;
}

const reasons: Partial<Record<string, string>> = {
  legacy_name_variants: "Name spelt several ways",
  legacy_revision_in_colorway: "Revision in the colourway",
  legacy_material_conflict: "Conflicting materials",
  legacy_cancellation_unclear: "Unclear cancellation",
  legacy_invalid_date: "Unreadable date",
  legacy_dates_out_of_order: "Group buy ends before it launches",
  legacy_short_id_conflict: "Legacy alias already in use",
  legacy_thumbnail_unavailable: "Thumbnail not copied",
  legacy_square_thumbnail_unavailable: "Square thumbnail not copied",
  legacy_sales_graph_unavailable: "Sales graph not copied",
  legacy_note_vendor_unmatched: "Note names an unmatched vendor",
  legacy_note_conflicting_dates: "Note gives conflicting dates",
  legacy_note_new_colours: "Note adds unlisted colour codes",
  legacy_note_colours_unread: "Unreadable colour line",
  legacy_note_prices_unread: "Price list left in the note",
  legacy_listing_regions_shared: "Listings share a region",
  legacy_unknown_region: "Unknown region",
};

/** A short label for a review reason, or the reason itself when it has none. */
export function reason(code: string) {
  return reasons[code] ?? code;
}
