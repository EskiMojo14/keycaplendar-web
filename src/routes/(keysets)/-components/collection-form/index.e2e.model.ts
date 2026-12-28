import type { Page } from "@playwright/test";

import * as creatorCopy from "#/routes/(keysets)/-components/collection-creator/copy";
import type { CollectionIcon } from "#/shared/lib/keysets/collections";
import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./copy";

class CollectionFormModel extends ComponentObjectModel {
  readonly root;
  readonly name;
  readonly submit;
  readonly cancel = this.page
    .getByRole("dialog")
    .getByRole("button", { name: copy.cancel, exact: true });

  constructor(page: Page, title: string, submitLabel: string) {
    super(page);
    this.root = page.getByRole("dialog", { name: title, exact: true });
    this.name = this.root.getByRole("textbox", { name: copy.name });
    this.submit = this.root.getByRole("button", { name: submitLabel, exact: true });
  }

  getIcon(icon: CollectionIcon) {
    return this.root
      .getByRole("group", { name: copy.icon.legend, exact: true })
      .getByRole("button", { name: copy.icon.options[icon], exact: true });
  }
}

export class CreateCollectionDialogModel extends CollectionFormModel {
  readonly nameNeeded = this.root.getByText(copy.visibility.nameNeeded);
  readonly sharedOption = this.root.getByRole("radio", { name: copy.visibility.shared });

  constructor(page: Page) {
    super(page, copy.create, copy.createAction);
  }

  getCreator(name: string) {
    return this.root.getByText(creatorCopy.createdBy(name), { exact: true });
  }
}

export class EditCollectionDialogModel extends CollectionFormModel {
  constructor(page: Page) {
    super(page, copy.edit, copy.save);
  }
}
