import type { Page } from "@playwright/test";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { DataDialog, DataListPage } from "#/routes/_signed-in/manage/data/route.e2e.model";

import * as copy from "./-copy";

export class DesignersPage extends DataListPage {
  createDialog = new DataDialog(this.dialog(copy.create), dataCopy.create);
  editDialog = new DataDialog(this.dialog(copy.edit), dataCopy.save);

  constructor(page: Page) {
    super(page, "designers", copy);
  }
}
