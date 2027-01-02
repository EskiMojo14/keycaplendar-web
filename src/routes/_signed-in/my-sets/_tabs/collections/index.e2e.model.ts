import * as creatorCopy from "#/routes/(keysets)/-components/collection-creator/copy";
import * as formCopy from "#/routes/(keysets)/-components/collection-form/copy";
import {
  CreateCollectionDialogModel,
  EditCollectionDialogModel,
} from "#/routes/(keysets)/-components/collection-form/index.e2e.model";
import * as rootCopy from "#/routes/-copy";
import * as mySetsCopy from "#/routes/_signed-in/my-sets/-copy";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

type CollectionAction = Exclude<keyof typeof copy.actions, "tooltip" | "label">;

export class CollectionsPage extends PageObjectModel {
  url = "/my-sets/collections";
  title = pageTitle(copy.metadata.title);
  tab = this.page.getByRole("link", { name: mySetsCopy.tabs.collections, exact: true });
  emptyTitle = this.page.getByRole("heading", { name: copy.emptyTitle });
  loadingPage = this.page.getByRole("progressbar", {
    name: rootCopy.fallback.loading,
    exact: true,
  });
  createButton = this.page.getByRole("button", { name: formCopy.create, exact: true });
  createDialog = new CreateCollectionDialogModel(this.page);
  editDialog = new EditCollectionDialogModel(this.page);

  getLink(name: string) {
    return this.main.getByRole("link", { name, exact: true });
  }

  getItem(name: string) {
    return this.main
      .getByRole("listitem")
      .filter({ has: this.page.getByRole("link", { name, exact: true }) });
  }

  async chooseAction(name: string, action: CollectionAction) {
    await this.page.getByRole("button", { name: copy.actions.label(name), exact: true }).click();
    await this.page.getByRole("menuitem", { name: copy.actions[action], exact: true }).click();
  }

  /** Starts sharing, once the dialog has shown how the owner will appear. */
  async share(name: string, creator: string) {
    await this.chooseAction(name, "share");
    const dialog = this.page.getByRole("alertdialog", { name: copy.sharing.startTitle(name) });
    await dialog.getByText(creatorCopy.createdBy(creator), { exact: true }).waitFor();
    await dialog.getByRole("button", { name: copy.actions.share }).click();
  }

  async stopSharing(name: string) {
    await this.chooseAction(name, "stopSharing");
    await this.page
      .getByRole("alertdialog", { name: copy.sharing.stopTitle(name) })
      .getByRole("button", { name: copy.actions.stopSharing })
      .click();
  }

  async delete(name: string) {
    await this.chooseAction(name, "delete");
    await this.page
      .getByRole("alertdialog", { name: copy.deletion.title(name) })
      .getByRole("button", { name: copy.actions.delete })
      .click();
  }
}
