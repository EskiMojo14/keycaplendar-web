import type { Page } from "@playwright/test";

import * as cardCopy from "#/routes/(keysets)/-components/keyset-card/copy";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { formatKeysetDesigners } from "#/routes/(keysets)/-keyset-designers";
import * as rootCopy from "#/routes/-copy";
import { paneSelector } from "#/shared/components/pane";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { expect } from "#e2e/fixtures";
import { PageObjectModel, TabObjectModel } from "#e2e/fixtures/base";

import type { Tab } from "./-constants";
import * as copy from "./-copy";

class ExploreTab extends TabObjectModel<ExplorePage> {
  readonly tab: Tab;

  constructor(page: Page, parent: ExplorePage, tab: Tab) {
    super(page, parent);
    this.tab = tab;
  }

  get url() {
    return this.tab === "calendar" ? "/" : `/${this.tab}`;
  }

  get tabName() {
    return copy.tabs.tab[this.tab].label;
  }

  get tabLink() {
    return this.parent.tabs.getByRole("link", { name: this.tabName, exact: true });
  }

  get tabPanel() {
    return this.parent.main;
  }

  matchesUrl(url: URL) {
    return super.matchesUrl(url) || (this.tab === "calendar" && url.pathname === "/calendar");
  }

  protected async expectSelected() {
    await expect(this.tabLink).toHaveAttribute("aria-current", "page", { timeout: 15_000 });
  }
}

export class ExplorePage extends PageObjectModel {
  url = "/";
  title = pageTitle(copy.metadata.calendar.title);
  tabs = this.page.getByRole("navigation", { name: copy.tabs.label, exact: true });
  addKeysetLink = this.page.getByRole("link", { name: rootCopy.navigation.addKeyset });
  /** Scrolls the results on its own from 905px, beside the filter sheet. */
  resultsPane = this.page.locator(paneSelector);

  filtersButton = this.page.getByRole("button", { name: copy.filters.label });
  sortField = new AutocompleteField(
    this.page.getByRole("combobox", { name: sortCopy.sort.sortBy }),
  );
  groupField = new AutocompleteField(
    this.page.getByRole("combobox", { name: sortCopy.grouping.label }),
  );
  /** Every group heading and set name in the results, in order. */
  resultHeadings = this.main.getByRole("heading");

  coloursField = new AutocompleteField(
    this.page.getByRole("combobox", { name: copy.filters.filter.colours }),
  );
  excludeColoursButton = this.page.getByRole("button", {
    name: copy.filters.filter.excludeColoursLabel,
  });

  /** The contents of a result's card, by the keyset's full name. */
  getCard(name: string, designers: ReadonlyArray<string>) {
    const root = this.main.getByRole("article", { name, exact: true });
    return {
      root,
      image: root.getByRole("img", { name: cardCopy.thumbnailAlt(name), exact: true }),
      designer: root.getByText(formatKeysetDesigners(designers) ?? "", { exact: true }),
    };
  }

  getTab(tab: Tab) {
    return new ExploreTab(this.page, this, tab);
  }
}
