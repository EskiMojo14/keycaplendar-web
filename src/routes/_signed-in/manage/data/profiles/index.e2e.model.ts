import type { Locator, Page } from "@playwright/test";

import { DataDialog, DataListPage } from "#/routes/_signed-in/manage/data/route.e2e.model";

import * as copy from "./-copy";

class ProfileDialog extends DataDialog {
  cherry: Locator;
  manufacturer: Locator;
  material: Locator;
  sculpt: Locator;

  constructor(root: Locator, submitLabel: string) {
    super(root, submitLabel);
    this.cherry = root.getByRole("checkbox", { name: copy.cherry });
    this.manufacturer = root.getByRole("combobox", { name: copy.manufacturer });
    this.material = root.getByRole("combobox", { name: copy.material });
    this.sculpt = root.getByRole("textbox", { name: copy.sculpt });
  }

  getOption(name: string) {
    return this.root.getByRole("option", { name, exact: true });
  }
}

export class ProfilesPage extends DataListPage<ProfileDialog> {
  createDialog = new ProfileDialog(this.dialog(copy.create), copy.createAction);
  editDialog = new ProfileDialog(this.dialog(copy.edit), copy.save);

  constructor(page: Page) {
    super(page, "profiles", {
      create: copy.create,
      edit: copy.edit,
      emptyTitle: copy.emptyTitle,
      emptyAction: copy.emptyAction,
      editLabel: copy.editProfile,
      deleteLabel: copy.deleteProfile.label,
    });
  }
}
