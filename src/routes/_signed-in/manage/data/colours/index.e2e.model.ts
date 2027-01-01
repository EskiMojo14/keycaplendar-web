import type { Locator, Page } from "@playwright/test";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import { DataDialog, DataManagementPage } from "#/routes/_signed-in/manage/data/route.e2e.model";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";

import * as copy from "./-copy";

class ColourDialog extends DataDialog {
  system: AutocompleteField;
  code: Locator;
  hex: Locator;
  allowCopy: Locator;
  picker: Locator;

  constructor(root: Locator, submitLabel: string) {
    super(root, submitLabel);
    this.system = new AutocompleteField(root.getByRole("combobox", { name: copy.system }));
    this.code = root.getByRole("textbox", { name: copy.code });
    this.hex = root.getByRole("textbox", { name: copy.hex });
    this.allowCopy = root.getByRole("checkbox", { name: copy.allowCopy });
    this.picker = root.getByLabel("Choose colour");
  }
}

export class ColoursPage extends DataManagementPage {
  systemsHeading = this.page.getByRole("heading", { name: copy.systemsHeading, level: 2 });
  coloursHeading = this.page.getByRole("heading", { name: copy.coloursHeading, level: 2 });
  createMenu = this.page.getByRole("button", { name: copy.createMenu });
  createSystemItem = this.page.getByRole("menuitem", { name: copy.system });
  createColourItem = this.page.getByRole("menuitem", { name: copy.colour, exact: true });
  createSystemDialog = new DataDialog(this.dialog(copy.createSystem), dataCopy.create);
  editSystemDialog = new DataDialog(this.dialog(copy.editSystem), dataCopy.save);
  createColourDialog = new ColourDialog(this.dialog(copy.createColour), dataCopy.create);
  editColourDialog = new ColourDialog(this.dialog(copy.editColour), dataCopy.save);
  anyDialog = this.page.getByRole("dialog");

  constructor(page: Page) {
    super(page, "colours");
  }

  private dialog(name: string) {
    return this.page.getByRole("dialog", { name });
  }

  /** A confirmation, which uses the alert-dialog role unlike the forms. */
  private alertDialog(name: string) {
    return this.page.getByRole("alertdialog", { name });
  }

  /** The tab for a colour system's group of colours. */
  getSystemTab(name: string) {
    return this.page.getByRole("tab", { name, exact: true });
  }

  getSystemPanel(name: string) {
    return this.page.getByRole("tabpanel", { name, exact: true });
  }

  getColours(system: string) {
    return this.getSystemPanel(system).getByRole("listitem");
  }

  getEditSystemButton(name: string) {
    return this.page.getByRole("button", { name: copy.editSystemLabel(name) });
  }

  getDeleteSystemButton(name: string) {
    return this.page.getByRole("button", { name: copy.deleteSystemLabel(name) });
  }

  getDeleteSystemDialog(name: string) {
    return new DataDialog(this.alertDialog(copy.deleteSystemLabel(name)), dataCopy.deleteAction);
  }

  getEditColourButton(system: string, code: string) {
    return this.page.getByRole("button", { name: copy.editColourLabel(system, code) });
  }

  getDeleteColourButton(system: string, code: string) {
    return this.page.getByRole("button", { name: copy.deleteColourLabel(system, code) });
  }

  getDeleteColourDialog(system: string, code: string) {
    return new DataDialog(
      this.alertDialog(copy.deleteColourLabel(system, code)),
      dataCopy.deleteAction,
    );
  }

  async openCreateSystemDialog() {
    await this.createMenu.click();
    await this.createSystemItem.click();
    return this.createSystemDialog;
  }

  async openCreateColourDialog() {
    await this.createMenu.click();
    await this.createColourItem.click();
    return this.createColourDialog;
  }
}
