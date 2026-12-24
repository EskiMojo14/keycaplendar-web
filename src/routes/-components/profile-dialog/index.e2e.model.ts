import type { Locator } from "@playwright/test";

import * as accountCopy from "#/routes/-components/account-menu/copy";
import { expect, waitForHydration } from "#e2e/fixtures";
import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./copy";

const { avatar } = copy.profile;

type PictureUpload = Parameters<Locator["setInputFiles"]>[0];

/** The Edit profile dialog, opened from the signed-in account menu. */
export class ProfileDialog extends ComponentObjectModel {
  accountButton = this.page
    .getByRole("banner")
    .getByRole("button", { name: accountCopy.label, exact: true });
  menuItem = this.page.getByRole("menuitem", { name: accountCopy.editProfile });
  root = this.page.getByRole("dialog", { name: copy.profile.title });
  displayName = this.root.getByRole("textbox", { name: copy.profile.displayName.label });
  /** The picture being edited, named after the name it represents. */
  preview = this.root.getByRole("region", { name: avatar.label }).getByRole("img");
  previewImage = this.preview.getByAltText("");
  upload = this.root.getByRole("button", { name: avatar.upload, exact: true });
  /** The native input the Upload button opens. It is hidden, so set files on it directly. */
  pictureInput = this.root.getByLabel(avatar.upload, { exact: true });
  remove = this.root.getByRole("button", { name: avatar.remove, exact: true });
  restoreOriginal = this.root.getByRole("button", { name: avatar.restoreOriginal, exact: true });
  save = this.root.getByRole("button", { name: copy.profile.save, exact: true });
  cancel = this.root.getByRole("button", { name: copy.profile.cancel, exact: true });
  saveError = this.root.getByText(copy.profile.error);
  unreadablePicture = this.root.getByText(avatar.invalid);
  missingPicture = this.root.getByText(avatar.missing);

  getFallbackHint(name: string) {
    return this.root.getByText(copy.profile.displayName.fallback(name), { exact: true });
  }

  async open() {
    await waitForHydration(this.page);
    await this.accountButton.click();
    await this.menuItem.click();
    await expect(this.root).toBeVisible();
  }

  async choosePicture(files: PictureUpload) {
    await this.pictureInput.setInputFiles(files);
  }

  /** Saves the profile and waits for the dialog to close. */
  async saveAndClose() {
    await this.save.click();
    await expect(this.root).toBeHidden();
  }
}
