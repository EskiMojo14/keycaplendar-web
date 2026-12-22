import * as crypto from "node:crypto";

import sharp from "sharp";

import * as usersCopy from "#/routes/_signed-in/manage/_admin/users/-copy";
import { UsersPage } from "#/routes/_signed-in/manage/_admin/users/index.e2e.model";
import { Banner } from "#/shared/components/banner/index.e2e.model";
import { Snackbar } from "#/shared/components/snackbar/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  supabaseFixtures,
} from "#e2e/fixtures";
import { signInWithLocalEmail } from "#e2e/fixtures/local-sign-in";
import type { AppSupabaseClient } from "#types/supabase";

import * as copy from "./copy";
import { ProfileDialog } from "./index.e2e.model";

// `avatarBucket` lives in a module that reads Vite's environment, which Playwright does not provide.
const avatarBucket = "avatars";
const portrait = "test/common/fixtures/ws-mizu-square.jpg";
const landscape = "test/common/fixtures/kat-lich.png";

const test = createTest({
  appBar: AppBar,
  banner: Banner,
  profileDialog: ProfileDialog,
  snackbar: Snackbar,
  usersPage: UsersPage,
});
const profileTest = test.extend(authenticationFixtures).extend(supabaseFixtures);
const adminTest = test
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

async function storedAvatars(supabaseAdmin: AppSupabaseClient, userId: string) {
  const { data, error } = await supabaseAdmin.storage.from(avatarBucket).list(userId);
  if (error) throw error;
  return data.map(({ name }) => `${userId}/${name}`);
}

async function removeStoredAvatars(supabaseAdmin: AppSupabaseClient, userId: string) {
  const paths = await storedAvatars(supabaseAdmin, userId);
  if (!paths.length) return;
  const { error } = await supabaseAdmin.storage.from(avatarBucket).remove(paths);
  if (error) throw error;
}

async function readProfile(supabaseAdmin: AppSupabaseClient, userId: string) {
  const { data } = await supabaseAdmin
    .from("user_metadata")
    .select("display_name, avatar_source, avatar_path, profile_reset_at")
    .eq("user_id", userId)
    .single()
    .throwOnError();
  return data;
}

function avatarUrlPattern(userId: string) {
  return new RegExp(`/storage/v1/object/public/${avatarBucket}/${userId}/[0-9a-f-]{36}\\.webp$`);
}

profileTest(
  "users can choose a display name and upload, replace, and remove a picture",
  async ({ page, appBar, profileDialog, testUser, supabaseAdmin, testStack }) => {
    testStack.defer(() => removeStoredAvatars(supabaseAdmin, testUser.id));
    await page.goto("/");
    await profileDialog.open();
    await expect(profileDialog.getFallbackHint(testUser.email)).toBeVisible();
    await profileDialog.displayName.fill("  Taylor Reed  ");
    await profileDialog.choosePicture(portrait);
    await expect(profileDialog.previewImage).toBeVisible();
    await profileDialog.saveAndClose();

    const accountImage = appBar.accountButton.getByAltText("");
    await expect(accountImage).toHaveAttribute("src", avatarUrlPattern(testUser.id));
    await expect.poll(() => storedAvatars(supabaseAdmin, testUser.id)).toHaveLength(1);
    const [firstPath] = await storedAvatars(supabaseAdmin, testUser.id);
    if (!firstPath) throw new Error("The uploaded avatar was not stored.");
    const { data: stored, error } = await supabaseAdmin.storage
      .from(avatarBucket)
      .download(firstPath);
    if (error) throw error;
    const metadata = await sharp(Buffer.from(await stored.arrayBuffer())).metadata();
    expect({ format: metadata.format, width: metadata.width, height: metadata.height }).toEqual({
      format: "webp",
      width: 256,
      height: 256,
    });
    expect(metadata.exif).toBeUndefined();
    expect(await readProfile(supabaseAdmin, testUser.id)).toMatchObject({
      display_name: "Taylor Reed",
      avatar_source: "custom",
      avatar_path: firstPath,
    });
    await appBar.accountButton.click();
    await expect(appBar.getAccountGroup(`Taylor Reed ${testUser.email}`)).toBeVisible();
    await page.keyboard.press("Escape");

    await test.step("replacing the picture removes the previous upload", async () => {
      await profileDialog.open();
      await expect(profileDialog.displayName).toHaveValue("Taylor Reed");
      await profileDialog.choosePicture(landscape);
      await profileDialog.saveAndClose();
      await expect(accountImage).not.toHaveAttribute("src", new RegExp(`${firstPath}$`));
      await expect
        .poll(() => storedAvatars(supabaseAdmin, testUser.id))
        .toEqual([expect.not.stringMatching(firstPath)]);
    });

    await test.step("removing the picture shows the initial and deletes the upload", async () => {
      await profileDialog.open();
      await profileDialog.remove.click();
      await expect(profileDialog.previewImage).toBeHidden();
      await profileDialog.saveAndClose();
      await expect(appBar.accountButton.getByText("T", { exact: true })).toBeVisible();
      await expect.poll(() => storedAvatars(supabaseAdmin, testUser.id)).toEqual([]);
      await page.reload();
      await expect(appBar.accountButton.getByText("T", { exact: true })).toBeVisible();
    });
  },
);

profileTest(
  "users can return to their sign-in account's name and picture",
  async ({ page, appBar, profileDialog, testUser, supabaseAdmin }) => {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(testUser.id, {
      user_metadata: { full_name: "Provider Name", avatar_url: "/logo192.png" },
    });
    if (error) throw error;
    // The session's claims carry the provider metadata, so sign in again to pick it up.
    await signInWithLocalEmail(page, testUser.email);
    const accountImage = appBar.accountButton.getByAltText("");
    await expect(accountImage).toHaveAttribute("src", "/logo192.png");

    await profileDialog.open();
    await expect(profileDialog.getFallbackHint("Provider Name")).toBeVisible();
    await expect(profileDialog.restoreOriginal).toBeHidden();
    await profileDialog.remove.click();
    await profileDialog.displayName.fill("Custom Name");
    await profileDialog.saveAndClose();
    await expect(appBar.accountButton.getByText("C", { exact: true })).toBeVisible();
    expect(await readProfile(supabaseAdmin, testUser.id)).toMatchObject({
      display_name: "Custom Name",
      avatar_source: "none",
    });

    await profileDialog.open();
    await profileDialog.restoreOriginal.click();
    await expect(profileDialog.previewImage).toBeVisible();
    await profileDialog.displayName.clear();
    await profileDialog.saveAndClose();
    await expect(accountImage).toHaveAttribute("src", "/logo192.png");
    await appBar.accountButton.click();
    await expect(appBar.getAccountGroup(`Provider Name ${testUser.email}`)).toBeVisible();
    expect(await readProfile(supabaseAdmin, testUser.id)).toMatchObject({
      display_name: null,
      avatar_source: "provider",
      avatar_path: null,
    });
  },
);

profileTest(
  "an image the server cannot read is rejected without changing the profile",
  async ({ page, profileDialog, testUser, supabaseAdmin, testStack }) => {
    testStack.defer(() => removeStoredAvatars(supabaseAdmin, testUser.id));
    await page.goto("/");
    await profileDialog.open();
    await profileDialog.choosePicture({
      name: "broken.png",
      mimeType: "image/png",
      buffer: Buffer.from("This is not an image."),
    });
    await profileDialog.save.click();

    await expect(profileDialog.unreadablePicture).toBeVisible();
    await expect(profileDialog.root).toBeVisible();
    expect(await readProfile(supabaseAdmin, testUser.id)).toMatchObject({
      avatar_source: "provider",
      avatar_path: null,
    });
    expect(await storedAvatars(supabaseAdmin, testUser.id)).toEqual([]);
  },
);

profileTest(
  "saving explains when the uploaded picture was removed while editing",
  async ({ page, appBar, profileDialog, testUser, supabaseAdmin, testStack }) => {
    testStack.defer(() => removeStoredAvatars(supabaseAdmin, testUser.id));
    await page.goto("/");
    await profileDialog.open();
    await profileDialog.choosePicture(portrait);
    await profileDialog.saveAndClose();
    await expect(appBar.accountButton.getByAltText("")).toHaveAttribute(
      "src",
      avatarUrlPattern(testUser.id),
    );

    await profileDialog.open();
    // Reset the profile behind the open dialog, as an admin reset would.
    await supabaseAdmin
      .from("user_metadata")
      .update({ avatar_source: "provider", avatar_path: null })
      .eq("user_id", testUser.id)
      .throwOnError();
    await removeStoredAvatars(supabaseAdmin, testUser.id);
    await profileDialog.save.click();

    await expect(profileDialog.missingPicture).toBeVisible();
    await expect(profileDialog.root).toBeVisible();
    await profileDialog.remove.click();
    await profileDialog.saveAndClose();
    expect(await readProfile(supabaseAdmin, testUser.id)).toMatchObject({
      avatar_source: "none",
      avatar_path: null,
    });
  },
);

profileTest(
  "deleting an account removes its uploaded pictures",
  async ({ page, appBar, profileDialog, snackbar, testUser, supabaseAdmin, testStack }) => {
    testStack.defer(() => removeStoredAvatars(supabaseAdmin, testUser.id));
    await page.goto("/");
    await profileDialog.open();
    await profileDialog.choosePicture(portrait);
    await profileDialog.saveAndClose();
    await expect.poll(() => storedAvatars(supabaseAdmin, testUser.id)).toHaveLength(1);

    await appBar.accountButton.click();
    await appBar.deleteAccount.click();
    await appBar.deleteAccountDialog.getByRole("button", { name: "Delete account" }).click();
    await expect(snackbar.getMessage("Your account has been deleted.")).toBeVisible();
    await expect.poll(() => storedAvatars(supabaseAdmin, testUser.id)).toEqual([]);
  },
);

adminTest(
  "an admin can reset a profile, and its owner is told until they act on it",
  async ({ page, banner, profileDialog, snackbar, supabaseAdmin, testStack, usersPage }) => {
    const email = `reset-${crypto.randomUUID()}@example.com`;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { full_name: "Provider Name" },
    });
    if (error) throw error;
    const userId = data.user.id;
    testStack.defer(async () => {
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (deleteError && deleteError.code !== "user_not_found") throw deleteError;
    });
    testStack.defer(() => removeStoredAvatars(supabaseAdmin, userId));

    const avatarPath = `${userId}/${crypto.randomUUID()}.webp`;
    const avatar = await sharp(portrait).resize(256, 256).webp().toBuffer();
    const { error: uploadError } = await supabaseAdmin.storage
      .from(avatarBucket)
      .upload(avatarPath, avatar, { contentType: "image/webp" });
    if (uploadError) throw uploadError;
    await supabaseAdmin
      .from("user_metadata")
      .update({ display_name: "Custom Name", avatar_source: "custom", avatar_path: avatarPath })
      .eq("user_id", userId)
      .throwOnError();

    await usersPage.goto();
    await usersPage.openUser(email);
    await usersPage.getResetProfileButton("Custom Name").click();
    const dialog = usersPage.getResetProfileDialog("Custom Name");
    await dialog.cancel.click();
    expect(await readProfile(supabaseAdmin, userId)).toMatchObject({ display_name: "Custom Name" });

    await usersPage.getResetProfileButton("Custom Name").click();
    await dialog.confirm.click();
    await expect(snackbar.getMessage(usersCopy.list.profileReset)).toBeVisible();
    await expect(usersPage.getResetProfileButton("Provider Name")).toBeDisabled();
    const reset = await readProfile(supabaseAdmin, userId);
    expect(reset).toMatchObject({
      display_name: null,
      avatar_source: "provider",
      avatar_path: null,
    });
    expect(reset.profile_reset_at).not.toBeNull();
    await expect.poll(() => storedAvatars(supabaseAdmin, userId)).toEqual([]);

    await test.step("the user is told until they act on the notice", async () => {
      await signInWithLocalEmail(page, email);
      await expect(banner.getMessage(copy.resetNotice.message)).toBeVisible();
      await page.reload();
      await expect(banner.getMessage(copy.resetNotice.message)).toBeVisible();
      expect((await readProfile(supabaseAdmin, userId)).profile_reset_at).not.toBeNull();

      await banner.getAction(copy.resetNotice.action).click();
      await expect(profileDialog.root).toBeVisible();
      await expect(profileDialog.getFallbackHint("Provider Name")).toBeVisible();
      await expect
        .poll(async () => (await readProfile(supabaseAdmin, userId)).profile_reset_at)
        .toBeNull();
      await profileDialog.cancel.click();
    });

    await test.step("the notice is not repeated", async () => {
      await page.reload();
      // Opening the dialog waits for hydration, after which the notice would have been shown.
      await profileDialog.open();
      await profileDialog.cancel.click();
      await expect(banner.getMessage(copy.resetNotice.message)).toBeHidden();
    });
  },
);
