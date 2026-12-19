import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as formCopy from "./-components/form/copy";
import * as copy from "./-copy";

export class EditKeysetPage extends PageObjectModel {
  keysetId = "";
  title = pageTitle(copy.edit.title);
  colourway = this.page.getByRole("textbox", { name: formCopy.fields.colorway });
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
}
