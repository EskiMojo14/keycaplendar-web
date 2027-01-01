import { ManagePage } from "#/routes/_signed-in/manage/index.e2e.model";
import { EditKeysetPage } from "#/routes/_signed-in/manage/keysets/edit.$id.e2e.model";
import {
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  seedOwnKeyset,
  supabaseFixtures,
} from "#e2e/fixtures";

import { ReviewPage } from "./index.e2e.model";

const test = createTest({
  editKeysetPage: EditKeysetPage,
  managePage: ManagePage,
  reviewPage: ReviewPage,
})
  .extend(authenticationFixtures)
  .extend(supabaseFixtures)
  .extend(databaseFixtures);

test("editors open a keyset's review issues from Manage", async ({
  localDatabase,
  managePage,
  page,
  reviewPage,
  supabaseAdmin,
  testStack,
  testUser,
}) => {
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
  // Deleting the keyset removes its issues too.
  await supabaseAdmin
    .from("catalog_review_issues")
    .insert({
      keyset_id: keyset.id,
      reason: "legacy_note_prices_unread",
      details: "GB price $180 USD",
    })
    .throwOnError();

  await managePage.goto();
  await managePage.reviewLink.click();
  await expect(reviewPage.subjects).toBeVisible();
  await reviewPage.getSubject(keyset.name).click();

  await expect(page).toHaveURL(`/manage/review/keyset/${keyset.id}`);
  await expect(reviewPage.getSubject(keyset.name)).toHaveAttribute("aria-current", "page");
  await expect(reviewPage.getIssue("legacy_note_prices_unread")).toBeVisible();
  await expect(reviewPage.getIssueDetails("GB price $180 USD")).toBeVisible();

  await reviewPage.getTypeFilter("vendor").click();
  await expect(reviewPage.getSubject(keyset.name)).toBeHidden();
  await expect(page).toHaveURL(
    (url) => url.pathname === `/manage/review/keyset/${keyset.id}` && url.searchParams.has("types"),
  );
  await expect(reviewPage.getIssue("legacy_note_prices_unread")).toBeVisible();
  await reviewPage.getTypeFilter("keyset").click();
  await expect(reviewPage.getSubject(keyset.name)).toBeVisible();

  // Opening another subject keeps the filter.
  await reviewPage.getSubject(keyset.name).click();
  await expect(page).toHaveURL((url) => url.searchParams.has("types"));
});

test("editors dismiss issues one at a time or all at once, and undo each", async ({
  localDatabase,
  reviewPage,
  supabaseAdmin,
  testStack,
  testUser,
}) => {
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
  // Deleting the keyset removes its issues too.
  await supabaseAdmin
    .from("catalog_review_issues")
    .insert([
      { keyset_id: keyset.id, reason: "legacy_invalid_date", details: "Q3 2021?" },
      { keyset_id: keyset.id, reason: "legacy_thumbnail_unavailable" },
    ])
    .throwOnError();
  async function issues() {
    const { data } = await supabaseAdmin
      .from("catalog_review_issues")
      .select("reason, details")
      .eq("keyset_id", keyset.id)
      .order("reason")
      .throwOnError();
    return data;
  }

  await reviewPage.goto();
  await reviewPage.getSubject(keyset.name).click();
  await reviewPage.getDismissButton("legacy_invalid_date").click();

  await expect(reviewPage.getDismissedMessage(1)).toBeVisible();
  await expect(reviewPage.getIssue("legacy_invalid_date")).toBeHidden();
  await expect(reviewPage.getIssue("legacy_thumbnail_unavailable")).toBeVisible();
  await expect.poll(issues).toEqual([{ reason: "legacy_thumbnail_unavailable", details: null }]);

  await reviewPage.undoButton.click();
  await expect(reviewPage.getIssue("legacy_invalid_date")).toBeVisible();
  await expect(reviewPage.getIssueDetails("Q3 2021?")).toBeVisible();
  await expect.poll(issues).toEqual([
    { reason: "legacy_invalid_date", details: "Q3 2021?" },
    { reason: "legacy_thumbnail_unavailable", details: null },
  ]);

  await reviewPage.dismissAllButton.click();
  await expect(reviewPage.getDismissedMessage(2)).toBeVisible();
  await expect(reviewPage.resolvedState).toBeVisible();
  await expect(reviewPage.getSubject(keyset.name)).toBeHidden();
  await expect.poll(issues).toEqual([]);

  await reviewPage.undoButton.click();
  await expect(reviewPage.getIssue("legacy_invalid_date")).toBeVisible();
  await expect(reviewPage.getIssue("legacy_thumbnail_unavailable")).toBeVisible();
  await expect.poll(issues).toHaveLength(2);

  // Another editor has since resolved one, so only the other is dismissed and restored.
  await supabaseAdmin
    .from("catalog_review_issues")
    .delete()
    .eq("keyset_id", keyset.id)
    .eq("reason", "legacy_invalid_date")
    .throwOnError();
  await reviewPage.dismissAllButton.click();
  await expect(reviewPage.getDismissedMessage(1)).toBeVisible();
  await expect.poll(issues).toEqual([]);

  await reviewPage.undoButton.click();
  await expect(reviewPage.getIssue("legacy_thumbnail_unavailable")).toBeVisible();
  await expect(reviewPage.getIssue("legacy_invalid_date")).toBeHidden();
  await expect.poll(issues).toEqual([{ reason: "legacy_thumbnail_unavailable", details: null }]);
});

test("editors dismiss a keyset's issues beside the editor, opened from the queue", async ({
  editKeysetPage,
  localDatabase,
  page,
  reviewPage,
  supabaseAdmin,
  testStack,
  testUser,
}) => {
  testStack.defer(async () => {
    await localDatabase.sql`DELETE FROM private.user_roles WHERE user_id = ${testUser.id} AND role = 'editor'`;
  });
  await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${testUser.id}, 'editor')`;
  const keyset = await seedOwnKeyset({ admin: supabaseAdmin, testStack });
  // Deleting the keyset removes its issues too.
  await supabaseAdmin
    .from("catalog_review_issues")
    .insert([
      { keyset_id: keyset.id, reason: "legacy_invalid_date", details: "Q3 2021?" },
      { keyset_id: keyset.id, reason: "legacy_thumbnail_unavailable" },
    ])
    .throwOnError();
  async function reasons() {
    const { data } = await supabaseAdmin
      .from("catalog_review_issues")
      .select("reason")
      .eq("keyset_id", keyset.id)
      .order("reason")
      .throwOnError();
    return data.map(({ reason }) => reason);
  }
  // Wide enough for the sheet to sit beside the form rather than over it.
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto(`/manage/review/keyset/${keyset.id}`);
  await reviewPage.editKeysetLink.click();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === `/manage/keysets/edit/${keyset.id}` &&
      url.searchParams.get("issues") === "true",
  );
  await expect(editKeysetPage.reviewIssuesSheet).toBeVisible();
  await expect(editKeysetPage.reviewIssuesToggle).toHaveAccessibleDescription("2 issues to review");

  await reviewPage.getDismissButton("legacy_invalid_date").click();
  await expect(reviewPage.getDismissedMessage(1)).toBeVisible();
  await expect(reviewPage.getIssue("legacy_invalid_date")).toBeHidden();
  await expect(editKeysetPage.reviewIssuesToggle).toHaveAccessibleDescription("1 issue to review");
  await expect.poll(reasons).toEqual(["legacy_thumbnail_unavailable"]);

  // Closing keeps the badged toggle, which opens the sheet again.
  await editKeysetPage.reviewIssuesClose.click();
  await expect(editKeysetPage.reviewIssuesSheet).toBeHidden();
  await expect(page).toHaveURL((url) => !url.searchParams.has("issues"));
  await editKeysetPage.reviewIssuesToggle.click();
  await expect(editKeysetPage.reviewIssuesSheet).toBeVisible();
});
