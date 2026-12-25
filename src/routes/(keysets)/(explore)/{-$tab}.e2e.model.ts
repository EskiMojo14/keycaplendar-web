import type { Page } from "@playwright/test";

import * as rootCopy from "#/routes/-copy";
import { paneSelector } from "#/shared/components/pane";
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

  getTab(tab: Tab) {
    return new ExploreTab(this.page, this, tab);
  }
}
