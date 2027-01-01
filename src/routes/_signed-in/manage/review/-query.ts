import { mutationOptions, queryOptions, type QueryClient } from "@tanstack/react-query";

import * as keysetName from "#/routes/(keysets)/-keyset-name-copy";
import { naturalCollator } from "#/shared/lib/intl/collators";
import { batchQuery } from "#/shared/lib/supabase/pagination";
import type { AppSupabaseClient, TablesInsert } from "#types/supabase";

const keysetColumns = "id, profile, non_default_material, colorway, revision, thumbnail";

const reviewIssueColumns = `id, reason, details, created_at, keyset_id, listing_id, vendor_name,
  designer_name,
  keyset:keysets_with_status(${keysetColumns}),
  listing:listings(keyset:keysets_with_status(${keysetColumns}))`;

function selectReviewIssues(supabase: AppSupabaseClient) {
  return supabase.from("catalog_review_issues").select(reviewIssueColumns);
}

export type ReviewIssueRow = NonNullable<
  Awaited<ReturnType<typeof selectReviewIssues>>["data"]
>[number];

/** The columns that recreate a dismissed issue, so dismissal can be undone. */
export type ReviewIssueRecord = Pick<
  TablesInsert<"catalog_review_issues">,
  "keyset_id" | "listing_id" | "vendor_name" | "designer_name" | "reason" | "details" | "created_at"
>;

export interface ReviewIssue {
  id: number;
  reason: string;
  details: string | null;
  record: ReviewIssueRecord;
}

export const reviewSubjectKinds = ["keyset", "vendor", "designer"] as const;
export type ReviewSubjectKind = (typeof reviewSubjectKinds)[number];

interface ReviewSubjectBase {
  /** Unique across subject kinds. */
  key: string;
  /** Identifies the subject in the review page's path: a keyset ID, or a vendor or designer name. */
  id: string;
  name: string;
  issues: Array<ReviewIssue>;
}

export interface KeysetReviewSubject extends ReviewSubjectBase {
  kind: "keyset";
  thumbnail: string | null;
}

export interface VendorReviewSubject extends ReviewSubjectBase {
  kind: "vendor";
}

export interface DesignerReviewSubject extends ReviewSubjectBase {
  kind: "designer";
}

export type ReviewSubject = KeysetReviewSubject | VendorReviewSubject | DesignerReviewSubject;

type Subject =
  | Omit<KeysetReviewSubject, "issues">
  | Omit<VendorReviewSubject, "issues">
  | Omit<DesignerReviewSubject, "issues">;

function subjectOf(row: ReviewIssueRow): Subject | undefined {
  // A listing's issues belong with its keyset, which is where they are fixed.
  const keyset = row.keyset ?? row.listing?.keyset;
  if (keyset?.id) {
    return {
      kind: "keyset",
      key: `keyset:${keyset.id}`,
      id: keyset.id,
      name: keysetName.name({
        profile: keyset.profile ?? "",
        non_default_material: keyset.non_default_material,
        colorway: keyset.colorway ?? "",
        revision: keyset.revision,
      }),
      thumbnail: keyset.thumbnail || null,
    };
  }
  if (row.vendor_name !== null) {
    return {
      kind: "vendor",
      key: `vendor:${row.vendor_name}`,
      id: row.vendor_name,
      name: row.vendor_name,
    };
  }
  if (row.designer_name !== null) {
    return {
      kind: "designer",
      key: `designer:${row.designer_name}`,
      id: row.designer_name,
      name: row.designer_name,
    };
  }
  return undefined;
}

/**
 * Groups review issues by the keyset, vendor or designer they are about. Lists
 * keysets, then vendors, then designers; each by most issues, then by name.
 */
export function groupReviewSubjects(rows: ReadonlyArray<ReviewIssueRow>) {
  const subjects = new Map<string, ReviewSubject>();
  for (const row of rows) {
    const subject = subjectOf(row);
    if (!subject) continue;
    const issue = {
      id: row.id,
      reason: row.reason,
      details: row.details,
      record: {
        keyset_id: row.keyset_id,
        listing_id: row.listing_id,
        vendor_name: row.vendor_name,
        designer_name: row.designer_name,
        reason: row.reason,
        details: row.details,
        created_at: row.created_at,
      },
    };
    subjects
      .getOrInsertComputed(subject.key, () => ({ ...subject, issues: [] }))
      .issues.push(issue);
  }
  return subjects
    .values()
    .toArray()
    .toSorted(
      (first, second) =>
        reviewSubjectKinds.indexOf(first.kind) - reviewSubjectKinds.indexOf(second.kind) ||
        second.issues.length - first.issues.length ||
        naturalCollator.compare(first.name, second.name),
    );
}

export function getReviewSubjects(supabase: AppSupabaseClient) {
  return queryOptions({
    queryKey: ["catalog-review-issues", "__all__"],
    queryFn: async ({ signal }) =>
      groupReviewSubjects(
        await batchQuery(
          supabase
            .from("catalog_review_issues")
            .select(reviewIssueColumns)
            .order("created_at")
            .order("id"),
          signal,
        ),
      ),
  });
}

function invalidateReviewSubjects(client: QueryClient, supabase: AppSupabaseClient) {
  return client.invalidateQueries({ queryKey: getReviewSubjects(supabase).queryKey });
}

/**
 * Deletes issues an editor has checked; resolving an issue removes it. Resolves with those it
 * deleted, leaving out any that were already gone.
 */
export function dismissReviewIssues(supabase: AppSupabaseClient) {
  return mutationOptions({
    mutationKey: ["catalog-review-issues", "dismiss"],
    mutationFn: async (issues: ReadonlyArray<ReviewIssue>) => {
      const ids = issues.map((issue) => issue.id);
      const { data } = await supabase
        .from("catalog_review_issues")
        .delete()
        .in("id", ids)
        .select("id")
        .throwOnError();
      const deleted = new Set(data.map(({ id }) => id));
      const dismissed = issues.filter((issue) => deleted.has(issue.id));
      if (!dismissed.length) throw new Error("No review issues were dismissed.");
      return dismissed;
    },
    onSettled: (_data, _error, _issues, _result, { client }) =>
      invalidateReviewSubjects(client, supabase),
  });
}

/** Raises dismissed issues again, keeping when each was first raised. */
export function restoreReviewIssues(supabase: AppSupabaseClient) {
  return mutationOptions({
    mutationFn: async (issues: ReadonlyArray<ReviewIssue>) => {
      await supabase
        .from("catalog_review_issues")
        .insert(issues.map((issue) => issue.record))
        .throwOnError();
    },
    onSettled: (_data, _error, _issues, _result, { client }) =>
      invalidateReviewSubjects(client, supabase),
  });
}
