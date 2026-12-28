import type { Page } from "@playwright/test";

import { DataDialog, DataListPage } from "#/routes/_signed-in/manage/data/route.e2e.model";

import * as copy from "./-copy";

export class RegionsPage extends DataListPage {
  createDialog = new DataDialog(this.dialog(copy.create), copy.createAction);
  editDialog = new DataDialog(this.dialog(copy.edit), copy.save);

  constructor(page: Page) {
    super(page, "regions", copy);
  }
}
