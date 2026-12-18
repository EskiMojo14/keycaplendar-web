import type { Locator, Page } from "@playwright/test";

import { DataDialog, DataListPage } from "#/routes/_signed-in/manage/data/route.e2e.model";

import * as copy from "./-copy";

class VendorDialog extends DataDialog {
  country: Locator;

  constructor(root: Locator, submitLabel: string) {
    super(root, submitLabel);
    this.country = root.getByRole("textbox", { name: copy.country });
  }
}

export class VendorsPage extends DataListPage<VendorDialog> {
  createDialog = new VendorDialog(this.dialog(copy.create), copy.createAction);
  editDialog = new VendorDialog(this.dialog(copy.edit), copy.save);

  constructor(page: Page) {
    super(page, "vendors", copy);
  }
}
