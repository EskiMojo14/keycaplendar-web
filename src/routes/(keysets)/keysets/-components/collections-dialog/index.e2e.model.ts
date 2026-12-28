import { CreateCollectionDialogModel } from "#/routes/(keysets)/-components/collection-form/index.e2e.model";
import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./copy";

export class CollectionsDialogModel extends ComponentObjectModel {
  root = this.page.getByRole("dialog", { name: copy.title, exact: true });
  createDialog = new CreateCollectionDialogModel(this.page);
  done = this.root.getByRole("button", { name: copy.done, exact: true });
  private newCollection = this.root.getByRole("button", { name: copy.create, exact: true });

  /** A collection's option, which is selected while it contains the keyset. */
  getCollection(name: string) {
    return this.root.getByRole("option", { name });
  }

  async openCreateDialog() {
    await this.newCollection.click();
    return this.createDialog;
  }
}
