import type { Locator, Page } from "@playwright/test";

import { clearSearch } from "#/shared/components/search/search-bar/copy";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { expect } from "#e2e/fixtures";
import { PageObjectModel, TabObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export type DataSection = keyof typeof copy.tabs;

class DataTab extends TabObjectModel<DataManagementPage> {
  readonly section: DataSection;

  constructor(page: Page, parent: DataManagementPage, section: DataSection) {
    super(page, parent);
    this.section = section;
  }

  get url() {
    return `/manage/data/${this.section}`;
  }

  get tabName() {
    return copy.tabs[this.section];
  }

  get tabLink() {
    return this.parent.tabs.getByRole("link", { name: this.tabName, exact: true });
  }

  get tabPanel() {
    return this.parent.main;
  }

  protected async expectSelected() {
    await expect(this.tabLink).toHaveAttribute("aria-current", "page", { timeout: 15_000 });
  }
}

/** Behaviour shared by every Data management section, including Colours. */
export abstract class DataManagementPage extends PageObjectModel {
  readonly section: DataSection;
  url: string;
  title: string;
  tabs = this.page.getByRole("navigation", { name: copy.tabsLabel, exact: true });
  search: Locator;
  clearSearch = this.page.getByRole("button", { name: clearSearch });
  noResults = this.page.getByRole("heading", { name: copy.noResultsTitle });
  loadMore = this.page.getByRole("button", { name: copy.loadMore });
  allResultsLoaded = this.page.getByRole("button", { name: copy.allResultsLoaded });

  constructor(page: Page, section: DataSection) {
    super(page);
    this.section = section;
    this.url = `/manage/data/${section}`;
    this.title = pageTitle(copy.tabs[section]);
    this.search = this.page.getByRole("searchbox", { name: copy.searchLabels[section] });
  }

  getTab(section: DataSection) {
    return new DataTab(this.page, this, section);
  }

  /** The current section's tab. */
  get tab() {
    return this.getTab(this.section);
  }

  /** Matches item text exactly, such as a name in the list. */
  getText(text: string) {
    return this.main.getByText(text, { exact: true });
  }
}

/** A create, edit or delete dialog for a single data item. */
export class DataDialog {
  readonly root: Locator;
  name: Locator;
  error: Locator;
  cancel: Locator;
  submit: Locator;

  constructor(root: Locator, submitLabel: string) {
    this.root = root;
    this.name = root.getByRole("textbox", { name: "Name" });
    this.error = root.getByRole("alert");
    this.cancel = root.getByRole("button", { name: "Cancel" });
    this.submit = root.getByRole("button", { name: submitLabel, exact: true });
  }
}

export interface DataListLabels {
  create: string;
  edit: string;
  emptyTitle: string;
  emptyAction: string;
  editLabel: (name: string) => string;
  deleteLabel: (name: string) => string;
}

/**
 * A section listing named items, each with Edit and Delete buttons.
 * Subclasses construct dialogs with their section's extra fields.
 */
export abstract class DataListPage<
  Dialog extends DataDialog = DataDialog,
> extends DataManagementPage {
  protected readonly labels: DataListLabels;
  createButton: Locator;
  emptyTitle: Locator;
  emptyAction: Locator;
  abstract createDialog: Dialog;
  abstract editDialog: Dialog;

  constructor(page: Page, section: DataSection, labels: DataListLabels) {
    super(page, section);
    this.labels = labels;
    this.createButton = this.page.getByRole("button", { name: labels.create });
    this.emptyTitle = this.page.getByRole("heading", { name: labels.emptyTitle });
    this.emptyAction = this.page.getByRole("button", { name: labels.emptyAction });
  }

  protected dialog(name: string) {
    return this.page.getByRole("dialog", { name });
  }

  /** A confirmation, which uses the alert-dialog role unlike the forms. */
  protected alertDialog(name: string) {
    return this.page.getByRole("alertdialog", { name });
  }

  getEditButton(name: string) {
    return this.page.getByRole("button", { name: this.labels.editLabel(name) });
  }

  getDeleteButton(name: string) {
    return this.page.getByRole("button", { name: this.labels.deleteLabel(name) });
  }

  /** The list item containing the named item's Edit button. */
  getItem(name: string) {
    return this.page.getByRole("listitem").filter({ has: this.getEditButton(name) });
  }

  getDeleteDialog(name: string) {
    const root = this.alertDialog(this.labels.deleteLabel(name));
    return new DataDialog(root, copy.deleteAction);
  }

  async openCreateDialog() {
    await this.createButton.click();
    return this.createDialog;
  }

  async openEditDialog(name: string) {
    await this.getEditButton(name).click();
    return this.editDialog;
  }

  /** Creates an item with only a name, waiting for it to appear. */
  async createItem(name: string) {
    const dialog = await this.openCreateDialog();
    await dialog.name.fill(name);
    await dialog.submit.click();
    await expect(this.getEditButton(name)).toBeVisible();
  }

  /** Opens the confirmation dialog and confirms deletion. */
  async deleteItem(name: string) {
    await this.getDeleteButton(name).click();
    await this.getDeleteDialog(name).submit.click();
  }
}
