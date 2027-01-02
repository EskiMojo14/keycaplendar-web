import * as crypto from "node:crypto";

import * as formCopy from "#/routes/(keysets)/-components/collection-form/copy";
import { KeysetDetailPages } from "#/routes/(keysets)/keysets/$id.{-$displayName}.e2e.model";
import * as detailCopy from "#/routes/(keysets)/keysets/-components/detail-actions/copy";
import { ProfileDialog } from "#/routes/-components/profile-dialog/index.e2e.model";
import { NotFoundPage } from "#/routes/__root.e2e.model";
import { SharedCollectionPage } from "#/routes/collections/$token.e2e.model";
import * as shareCopy from "#/shared/components/buttons/share-button/copy";
import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  authenticationFixtures,
  createTest,
  expect,
  seedOwnKeyset,
  supabaseFixtures,
} from "#e2e/fixtures";

import * as copy from "./-copy";
import { CollectionsPage } from "./index.e2e.model";

const test = createTest({
  collectionsPage: CollectionsPage,
  keysetDetailPages: KeysetDetailPages,
  navigationBar: NavigationBar,
  appBar: AppBar,
  snackbar: Snackbar,
  profileDialog: ProfileDialog,
  notFoundPage: NotFoundPage,
})
  .extend(authenticationFixtures)
  .extend(supabaseFixtures);

test("a collection made from a keyset's details can be shared until its owner stops", async ({
  page,
  baseURL,
  collectionsPage,
  keysetDetailPages,
  navigationBar,
  appBar,
  snackbar,
  profileDialog,
  supabaseAdmin: admin,
  testStack,
}) => {
  const keyset = await seedOwnKeyset({ admin, testStack });
  const name = `Wish list ${crypto.randomUUID()}`;

  const detailPage = keysetDetailPages.getKeyset({ ...keyset, revision: null });
  await page.goto(detailPage.url);
  await page.waitForLoadState("networkidle");
  const dialog = await detailPage.openCollections();
  const createDialog = await dialog.openCreateDialog();
  await createDialog.name.fill(name);
  await createDialog.submit.click();
  await expect(createDialog.root).toBeHidden();
  await expect(detailPage.collectionsButton).toHaveAccessibleDescription(
    detailCopy.inCollections(1),
  );

  await collectionsPage.goto();
  await expect(navigationBar.getLink("My Sets")).toHaveAttribute("aria-current", "page");
  await expect(collectionsPage.getItem(name)).toContainText("1 set");
  await collectionsPage.getLink(name).click();
  await expect(page).toHaveURL(/\/my-sets\/collections\/[\da-f]{16}$/);
  await expect(appBar.title).toHaveText(name);
  await expect(page.getByRole("article", { name: keyset.name, exact: true })).toBeVisible();

  await collectionsPage.goto();
  await page.waitForLoadState("networkidle");
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await collectionsPage.chooseAction(name, "share");
  await snackbar.getAction(copy.sharing.editProfile).click();
  await profileDialog.displayName.fill("Alex Morgan");
  await profileDialog.save.click();
  await expect(profileDialog.root).toBeHidden();
  await collectionsPage.share(name, "Alex Morgan");
  await snackbar.getAction(shareCopy.copyLink).click();
  await expect(snackbar.getMessage(shareCopy.linkCopied)).toBeVisible();
  await expect(collectionsPage.getItem(name)).toContainText("Shared");
  const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(shareUrl).toMatch(/\/collections\/[\w-]{16}$/);

  const browser = page.context().browser();
  if (!browser) throw new Error("A browser is required.");
  await using visitor = await browser.newContext({ baseURL });
  const sharedPage = new SharedCollectionPage(await visitor.newPage(), { shareUrl, name });
  const response = await sharedPage.goto();
  await expect(sharedPage.getKeyset(keyset.name)).toBeVisible();
  await expect(sharedPage.getCreator("Alex Morgan")).toBeVisible();
  // A shared cache would keep serving the page after its link stops working.
  expect(response?.headers()["cache-control"]).toBe("private, no-store");

  await collectionsPage.stopSharing(name);
  await expect(collectionsPage.getItem(name)).not.toContainText("Shared");
  const revoked = await sharedPage.goto({ expectTitle: false });
  expect(revoked?.status()).toBe(404);
  await expect(sharedPage.getKeyset(keyset.name)).toBeHidden();
});

test("collections can be edited, emptied, deleted, and shared as they are created", async ({
  page,
  collectionsPage,
  keysetDetailPages,
  snackbar,
  supabaseAdmin: admin,
  testUser,
  testStack,
}) => {
  const keyset = await seedOwnKeyset({ admin, testStack });
  const { data: collection } = await admin
    .from("collections")
    .insert({ name: "Before", user_id: testUser.id })
    .select("id")
    .single()
    .throwOnError();
  await admin
    .from("collection_keysets")
    .insert({ collection_id: collection.id, keyset_id: keyset.id })
    .throwOnError();

  await collectionsPage.goto();
  await page.waitForLoadState("networkidle");
  await collectionsPage.chooseAction("Before", "edit");
  await collectionsPage.editDialog.name.fill("After");
  await collectionsPage.editDialog.getIcon("palette").click();
  await collectionsPage.editDialog.submit.click();
  await expect(collectionsPage.getItem("After")).toContainText("1 set");

  const detailPage = keysetDetailPages.getKeyset({ ...keyset, revision: null });
  await page.goto(detailPage.url);
  await page.waitForLoadState("networkidle");
  await expect(detailPage.collectionsButton).toHaveAccessibleDescription(
    detailCopy.inCollections(1),
  );
  const dialog = await detailPage.openCollections();
  const removed = page.waitForResponse(
    (response) =>
      response.url().includes("/rest/v1/collection_keysets") &&
      response.request().method() === "DELETE",
  );
  await expect(dialog.getCollection("After")).toHaveAttribute("aria-selected", "true");
  await dialog.getCollection("After").click();
  await removed;
  await dialog.done.click();
  await expect(detailPage.collectionsButton).toHaveAccessibleDescription("");

  await collectionsPage.goto();
  await page.waitForLoadState("networkidle");
  await expect(collectionsPage.getItem("After")).toContainText("0 sets");
  await collectionsPage.chooseAction("After", "edit");
  await expect(collectionsPage.editDialog.getIcon("palette")).toBePressed();
  await collectionsPage.editDialog.cancel.click();
  await collectionsPage.delete("After");
  await expect(collectionsPage.emptyTitle).toBeVisible();

  const { createDialog } = collectionsPage;
  await collectionsPage.createButton.first().click();
  await expect(createDialog.nameNeeded).toBeVisible();
  await expect(createDialog.sharedOption).toBeDisabled();

  await admin
    .from("user_metadata")
    .update({ display_name: "Alex Morgan" })
    .eq("user_id", testUser.id)
    .throwOnError();
  await collectionsPage.goto();
  await page.waitForLoadState("networkidle");
  await collectionsPage.createButton.first().click();
  await createDialog.name.fill("Shared from the start");
  await createDialog.getIcon("shopping_cart").click();
  await createDialog.sharedOption.check();
  await expect(createDialog.getCreator("Alex Morgan")).toBeVisible();
  await createDialog.submit.click();
  await expect(collectionsPage.getItem("Shared from the start")).toContainText("0 sets · Shared");

  await collectionsPage.chooseAction("Shared from the start", "edit");
  await expect(collectionsPage.editDialog.getIcon("shopping_cart")).toBePressed();
  await collectionsPage.editDialog.cancel.click();

  const shared = snackbar.getMessage(formCopy.sharingStarted("Shared from the start"));
  await expect(shared).toBeVisible();
  await collectionsPage.stopSharing("Shared from the start");
  await expect(shared).toBeHidden();
});

test("deleting a shared collection can be undone, with its sets and link", async ({
  page,
  baseURL,
  collectionsPage,
  snackbar,
  supabaseAdmin: admin,
  testUser,
  testStack,
}) => {
  const keyset = await seedOwnKeyset({ admin, testStack });
  await admin
    .from("user_metadata")
    .update({ display_name: "Alex Morgan" })
    .eq("user_id", testUser.id)
    .throwOnError();
  const name = "Wish list";
  const shareToken = crypto.randomBytes(12).toString("base64url");
  const { data: collection } = await admin
    .from("collections")
    .insert({ name, user_id: testUser.id, share_token: shareToken })
    .select("id")
    .single()
    .throwOnError();
  await admin
    .from("collection_keysets")
    .insert({ collection_id: collection.id, keyset_id: keyset.id })
    .throwOnError();
  const browser = page.context().browser();
  if (!browser) throw new Error("A browser is required.");
  await using visitor = await browser.newContext({ baseURL });
  const sharedPage = new SharedCollectionPage(await visitor.newPage(), {
    shareUrl: new URL(`/collections/${shareToken}`, baseURL).href,
    name,
  });

  await collectionsPage.goto();
  await page.waitForLoadState("networkidle");
  await collectionsPage.delete(name);
  await expect(snackbar.getMessage(copy.deletion.deleted(name))).toBeVisible();
  await expect(collectionsPage.emptyTitle).toBeVisible();
  const deleted = await sharedPage.goto({ expectTitle: false });
  expect(deleted?.status()).toBe(404);

  await snackbar.getAction(copy.deletion.undo).click();
  await expect(snackbar.getMessage(copy.deletion.restored(name))).toBeVisible();
  await expect(collectionsPage.getItem(name)).toContainText("1 set · Shared");
  await sharedPage.goto();
  await expect(sharedPage.getKeyset(keyset.name)).toBeVisible();
});

test("deleting and undoing recover when the collection has already changed", async ({
  page,
  collectionsPage,
  snackbar,
  supabaseAdmin: admin,
  testUser,
}) => {
  const name = "Wish list";
  const { data: collection } = await admin
    .from("collections")
    .insert({ name, user_id: testUser.id })
    .select("id")
    .single()
    .throwOnError();
  const setDeletedAt = (deletedAt: Date | null) =>
    admin
      .from("collections")
      .update({ deleted_at: deletedAt?.toISOString() ?? null })
      .eq("id", collection.id)
      .throwOnError();
  await collectionsPage.goto();
  await page.waitForLoadState("networkidle");

  await setDeletedAt(new Date());
  await collectionsPage.delete(name);
  await expect(snackbar.getMessage(copy.deletion.alreadyDeleted(name))).toBeVisible();
  await expect(collectionsPage.emptyTitle).toBeVisible();

  // Another tab restores it before this one does.
  await setDeletedAt(null);
  await snackbar.getAction(copy.deletion.undo).click();
  await expect(snackbar.getMessage(copy.deletion.restored(name))).toBeVisible();
  await expect(collectionsPage.getItem(name)).toBeVisible();

  await collectionsPage.delete(name);
  await expect(snackbar.getMessage(copy.deletion.deleted(name))).toBeVisible();
  await setDeletedAt(new Date(Date.now() - 25 * 60 * 60 * 1000));
  await snackbar.getAction(copy.deletion.undo).click();
  await expect(snackbar.getMessage(copy.deletion.restoreExpired(name))).toBeVisible();
  await expect(collectionsPage.emptyTitle).toBeVisible();
});

test("undoing a deletion from the collection's own pages brings them back", async ({
  page,
  baseURL,
  collectionsPage,
  navigationBar,
  appBar,
  notFoundPage,
  snackbar,
  supabaseAdmin: admin,
  testUser,
}) => {
  const name = "Wish list";
  await admin
    .from("user_metadata")
    .update({ display_name: "Alex Morgan" })
    .eq("user_id", testUser.id)
    .throwOnError();
  const shareToken = crypto.randomBytes(12).toString("base64url");
  await admin
    .from("collections")
    .insert({ name, user_id: testUser.id, share_token: shareToken })
    .throwOnError();
  const sharedPage = new SharedCollectionPage(page, {
    shareUrl: new URL(`/collections/${shareToken}`, baseURL).href,
    name,
  });

  // Stay in the same document throughout, so that each page is cached before the deletion.
  await sharedPage.goto();
  await navigationBar.getLink("My Sets").click();
  await collectionsPage.tab.click();
  await collectionsPage.getLink(name).click();
  await expect(appBar.title).toHaveText(name);
  await page.goBack();
  await collectionsPage.delete(name);
  await expect(snackbar.getMessage(copy.deletion.deleted(name))).toBeVisible();

  await page.goForward();
  await expect(notFoundPage.heading).toBeVisible();
  await snackbar.getAction(copy.deletion.undo).click();
  await expect(appBar.title).toHaveText(name);

  await page.goBack();
  await collectionsPage.delete(name);
  await expect(snackbar.getMessage(copy.deletion.deleted(name))).toBeVisible();
  // Past the My Sets tab, to the shared page.
  await page.evaluate(() => history.go(-2));
  await expect(page).toHaveURL((url) => sharedPage.matchesUrl(url));
  await expect(notFoundPage.heading).toBeVisible();
  await snackbar.getAction(copy.deletion.undo).click();
  await expect(appBar.title).toHaveText(name);
});

test("Undo applies to the latest deletion, and is gone after signing out", async ({
  page,
  collectionsPage,
  appBar,
  snackbar,
  supabaseAdmin: admin,
  testUser,
}) => {
  await admin
    .from("collections")
    .insert(["First", "Second"].map((name) => ({ name, user_id: testUser.id })))
    .throwOnError();
  await collectionsPage.goto();
  await page.waitForLoadState("networkidle");

  await collectionsPage.delete("First");
  await expect(snackbar.getMessage(copy.deletion.deleted("First"))).toBeVisible();
  await collectionsPage.delete("Second");
  await expect(snackbar.getMessage(copy.deletion.deleted("Second"))).toBeVisible();
  await snackbar.getAction(copy.deletion.undo).click();
  await expect(collectionsPage.getItem("Second")).toBeVisible();
  await expect(collectionsPage.getItem("First")).toBeHidden();

  await collectionsPage.delete("Second");
  await expect(snackbar.getMessage(copy.deletion.deleted("Second"))).toBeVisible();
  await appBar.accountButton.click();
  await appBar.signOut.click();
  await expect(appBar.signIn).toBeAttached();
  await expect(snackbar.surface).toBeHidden();
});

test("sharing from an outdated list keeps the link that is already shared", async ({
  page,
  collectionsPage,
  snackbar,
  supabaseAdmin: admin,
  testUser,
}) => {
  await admin
    .from("user_metadata")
    .update({ display_name: "Alex Morgan" })
    .eq("user_id", testUser.id)
    .throwOnError();
  const { data: collection } = await admin
    .from("collections")
    .insert({ name: "Wish list", user_id: testUser.id })
    .select("id")
    .single()
    .throwOnError();
  await collectionsPage.goto();
  await expect(collectionsPage.getItem("Wish list")).not.toContainText("Shared");

  const shareToken = crypto.randomBytes(12).toString("base64url");
  await admin
    .from("collections")
    .update({ share_token: shareToken })
    .eq("id", collection.id)
    .throwOnError();
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await collectionsPage.share("Wish list", "Alex Morgan");
  await snackbar.getAction(shareCopy.copyLink).click();
  await expect(snackbar.getMessage(shareCopy.linkCopied)).toBeVisible();
  const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(shareUrl).pathname).toBe(`/collections/${shareToken}`);
});

test("a collection that is slow to open shows the loading page until it is ready", async ({
  page,
  collectionsPage,
  appBar,
  supabaseAdmin: admin,
  testUser,
  testStack,
}) => {
  await admin
    .from("collections")
    .insert({ name: "Wish list", user_id: testUser.id })
    .throwOnError();
  const response = Promise.withResolvers<void>();
  testStack.defer(() => response.resolve());
  await page.route("**/rest/v1/collections?*", async (route) => {
    if (new URL(route.request().url()).searchParams.has("short_id")) await response.promise;
    await route.continue();
  });
  await collectionsPage.goto();
  await collectionsPage.getLink("Wish list").click();
  await expect(collectionsPage.loadingPage).toBeVisible();
  await expect(appBar.banner).toBeVisible();
  response.resolve();
  await expect(appBar.title).toHaveText("Wish list");
});
