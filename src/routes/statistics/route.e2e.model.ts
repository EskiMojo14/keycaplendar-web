import { expect, type Page } from "@playwright/test";

import * as filterCopy from "#/routes/(keysets)/-components/catalogue-filter/copy";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import type { Tab, TimelineCategory } from "./-constants";
import * as copy from "./-copy";

export class StatisticsPage extends PageObjectModel {
  url = "/statistics/summary";
  title = pageTitle(copy.metadata.summary.title);
  tabs = this.page.getByRole("navigation", { name: copy.tabs.label });

  getTab(tab: Tab) {
    return this.tabs.getByRole("link", { name: copy.tabs.tab[tab].label, exact: true });
  }
}

export class StatisticsFilterSheet {
  readonly root;
  readonly reset;
  readonly firstYear;
  readonly lastYear;
  readonly profiles;
  readonly excludeProfiles;
  readonly anyCherry;
  readonly excludeMaterials;
  readonly manufacturers;
  readonly excludeManufacturers;

  constructor(page: Page) {
    this.root = page.getByRole("dialog", { name: copy.filters.label });
    this.reset = this.root.getByRole("button", { name: copy.filters.reset });
    this.firstYear = this.root.getByRole("slider", { name: copy.filters.years.first });
    this.lastYear = this.root.getByRole("slider", { name: copy.filters.years.last });
    this.profiles = new AutocompleteField(
      this.root.getByRole("combobox", { name: filterCopy.kind.profiles }),
    );
    this.excludeProfiles = this.root.getByRole("button", {
      name: filterCopy.excludeMode(filterCopy.kind.profiles),
    });
    this.anyCherry = this.root.getByRole("button", { name: filterCopy.anyCherry });
    this.excludeMaterials = this.root.getByRole("button", {
      name: filterCopy.excludeMode(filterCopy.kind.materials),
    });
    this.manufacturers = new AutocompleteField(
      this.root.getByRole("combobox", { name: filterCopy.kind.manufacturers }),
    );
    this.excludeManufacturers = this.root.getByRole("button", {
      name: filterCopy.excludeMode(filterCopy.kind.manufacturers),
    });
  }

  /** The Timelines choice of counting group buys or interest checks. */
  getTimeline(category: TimelineCategory) {
    return this.root
      .getByRole("group", { name: copy.timelines.categories.label })
      .getByRole("button", { name: copy.timelines.categories.options[category].label });
  }

  /** An option of the current view's own choice, such as Duration's measure. */
  getChoice(label: string) {
    return this.root.getByRole("button", { name: label, exact: true });
  }

  /** Moves the first year's thumb with the keyboard until it reaches `year`. */
  async startFrom(year: number) {
    await this.firstYear.focus();
    const current = Number(await this.firstYear.inputValue());
    const key = year > current ? "ArrowRight" : "ArrowLeft";
    for (let step = 0; step < Math.abs(year - current); step++) {
      await this.firstYear.press(key);
    }
    await expect(this.firstYear).toHaveValue(String(year));
  }
}
