import { expect, test } from "vite-plus/test";

import { groupReviewSubjects, type ReviewIssueRow } from "./-query";

function keyset(id: string, colorway: string) {
  return {
    id,
    profile: "KAT",
    non_default_material: null,
    colorway,
    revision: null,
    thumbnail: `https://example.test/${id}.png`,
  };
}

const lich = keyset("kat-lich", "Lich");
const mizu = keyset("kat-mizu", "Mizu");

function row(overrides: Partial<ReviewIssueRow> & Pick<ReviewIssueRow, "id">): ReviewIssueRow {
  return {
    reason: "legacy_invalid_date",
    details: null,
    created_at: "2026-12-22T00:00:00Z",
    keyset_id: overrides.keyset?.id ?? null,
    listing_id: null,
    vendor_name: null,
    designer_name: null,
    keyset: null,
    listing: null,
    ...overrides,
  };
}

test("groups issues by subject, keeping what restores each issue", () => {
  const [subject] = groupReviewSubjects([
    row({ id: 1, keyset: lich }),
    row({ id: 3, keyset: lich, reason: "legacy_note_prices_unread", details: "GB $120" }),
  ]);

  expect(subject).toMatchObject({
    kind: "keyset",
    key: "keyset:kat-lich",
    id: "kat-lich",
    name: "KAT Lich",
    thumbnail: "https://example.test/kat-lich.png",
  });
  expect(subject?.issues).toEqual([
    {
      id: 1,
      reason: "legacy_invalid_date",
      details: null,
      record: {
        keyset_id: "kat-lich",
        listing_id: null,
        vendor_name: null,
        designer_name: null,
        reason: "legacy_invalid_date",
        details: null,
        created_at: "2026-12-22T00:00:00Z",
      },
    },
    expect.objectContaining({ id: 3, details: "GB $120" }),
  ]);
});

test("lists keysets, vendors, then designers, each by most issues, then by name", () => {
  const subjects = groupReviewSubjects([
    row({ id: 1, designer_name: "Oblotzky" }),
    row({ id: 2, vendor_name: "NovelKeys" }),
    row({ id: 3, keyset: mizu }),
    row({ id: 4, keyset: lich }),
    row({ id: 5, vendor_name: "CannonKeys" }),
    row({ id: 6, vendor_name: "NovelKeys", reason: "legacy_name_variants" }),
  ]);

  expect(subjects.map((subject) => subject.key)).toEqual([
    "keyset:kat-lich",
    "keyset:kat-mizu",
    "vendor:NovelKeys",
    "vendor:CannonKeys",
    "designer:Oblotzky",
  ]);
});

test("puts a listing's issues with its keyset", () => {
  const subjects = groupReviewSubjects([
    row({ id: 1, keyset: lich }),
    row({
      id: 2,
      reason: "legacy_listing_regions_shared",
      listing_id: 7,
      listing: { keyset: lich },
    }),
  ]);

  expect(subjects).toHaveLength(1);
  expect(subjects[0]?.issues.map((issue) => issue.record.listing_id)).toEqual([null, 7]);
});

test("keeps designers and vendors with the same name apart", () => {
  const subjects = groupReviewSubjects([
    row({ id: 1, designer_name: "Oblotzky" }),
    row({ id: 2, vendor_name: "Oblotzky" }),
  ]);

  expect(subjects.map((subject) => subject.key)).toEqual(["vendor:Oblotzky", "designer:Oblotzky"]);
});
