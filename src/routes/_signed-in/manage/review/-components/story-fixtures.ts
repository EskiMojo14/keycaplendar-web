import type {
  ReviewIssue,
  ReviewIssueRecord,
  ReviewSubject,
} from "#/routes/_signed-in/manage/review/-query";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";

type Subject = Pick<ReviewIssueRecord, "keyset_id" | "vendor_name" | "designer_name">;

function issue(subject: Subject, id: number, reason: string, details: string | null): ReviewIssue {
  return {
    id,
    reason,
    details,
    record: {
      keyset_id: null,
      listing_id: null,
      vendor_name: null,
      designer_name: null,
      ...subject,
      reason,
      details,
      created_at: "2026-12-22T00:00:00Z",
    },
  };
}

const lich = { keyset_id: "kat-lich" };
const mizu = { keyset_id: "ws-mizu" };
const oblivion = { keyset_id: "sa-oblivion" };
const novelKeys = { vendor_name: "NovelKeys" };
const oblotzky = { designer_name: "Oblotzky" };

/** Example review subjects for stories. */
export const reviewSubjects: Array<ReviewSubject> = [
  {
    kind: "keyset",
    key: "keyset:kat-lich",
    id: "kat-lich",
    name: "KAT Lich",
    thumbnail: katLichThumbnail,
    issues: [
      issue(lich, 1, "legacy_invalid_date", "Launch date: Q3 2021?"),
      issue(lich, 2, "legacy_note_prices_unread", "GB pricing\nBase: $120\nNovelties: $45"),
    ],
  },
  {
    kind: "keyset",
    key: "keyset:ws-mizu",
    id: "ws-mizu",
    name: "WS Mizu",
    thumbnail: wsMizuThumbnail,
    issues: [issue(mizu, 3, "legacy_thumbnail_unavailable", null)],
  },
  {
    kind: "keyset",
    key: "keyset:sa-oblivion",
    id: "sa-oblivion",
    name: "SA Oblivion",
    thumbnail: null,
    issues: [issue(oblivion, 4, "legacy_material_conflict", "Profile: ABS. Colourway: PBT.")],
  },
  {
    kind: "vendor",
    key: "vendor:NovelKeys",
    id: "NovelKeys",
    name: "NovelKeys",
    issues: [issue(novelKeys, 5, "legacy_name_variants", "NovelKeys, Novelkeys, NK")],
  },
  {
    kind: "designer",
    key: "designer:Oblotzky",
    id: "Oblotzky",
    name: "Oblotzky",
    issues: [issue(oblotzky, 6, "legacy_name_variants", "Oblotzky, oblotzky")],
  },
];
