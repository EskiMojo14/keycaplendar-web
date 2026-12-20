import * as materialsCopy from "#/routes/_signed-in/manage/data/materials/-copy";
import { DataDialog } from "#/routes/_signed-in/manage/data/route.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as formCopy from "./-components/form/copy";
import * as copy from "./-copy";

export class EditKeysetPage extends PageObjectModel {
  keysetId = "";
  title = pageTitle(copy.edit.title);
  colourway = this.page.getByRole("textbox", { name: formCopy.fields.colorway });
  material = this.page.getByRole("combobox", { name: formCopy.fields.material });
  createMaterial = this.page.getByRole("button", { name: formCopy.fields.addMaterial });
  createMaterialDialog = new DataDialog(
    this.page.getByRole("dialog", { name: materialsCopy.create }),
    materialsCopy.createAction,
  );
  save = this.page
    .getByRole("toolbar", { name: formCopy.historyToolbar })
    .getByRole("button", { name: formCopy.save });

  get url() {
    return `/manage/keysets/edit/${encodeURIComponent(this.keysetId)}`;
  }

  async gotoKeyset(keysetId: string) {
    this.keysetId = keysetId;
    return this.goto();
  }

  /** An option in the open autocomplete listbox. */
  getOption(name: string) {
    return this.page.getByRole("option", { name, exact: true });
  }

  async selectMaterial(name: string) {
    await this.material.click();
    await this.getOption(name).click();
  }
}
