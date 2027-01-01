import type { Locator, Page } from "@playwright/test";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { DataDialog, DataListPage } from "#/routes/_signed-in/manage/data/route.e2e.model";

import * as copy from "./-copy";

class ManufacturerDialog extends DataDialog {
  country: Locator;

  constructor(root: Locator, submitLabel: string) {
    super(root, submitLabel);
    this.country = root.getByRole("textbox", { name: dataCopy.country });
  }
}

export class ManufacturersPage extends DataListPage<ManufacturerDialog> {
  createDialog = new ManufacturerDialog(this.dialog(copy.create), dataCopy.create);
  editDialog = new ManufacturerDialog(this.dialog(copy.edit), dataCopy.save);

  constructor(page: Page) {
    super(page, "manufacturers", copy);
  }
}
