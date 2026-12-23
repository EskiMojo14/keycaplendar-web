import { expect, type Page } from "@playwright/test";

import * as filterCopy from "#/routes/(keysets)/-components/catalogue-filter/copy";
import type { StatisticsGroupBy } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import type { KeysetStatus, StatisticsFilters } from "#/routes/statistics/-queries";
import * as tableCopy from "#/shared/components/data-table/copy";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field/index.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

class StatisticsFilterSheet {
  readonly root;
  readonly reset;
  readonly firstYear;
  readonly lastYear;
  readonly profiles;
  readonly manufacturers;

  constructor(page: Page) {
    this.root = page.getByRole("dialog", { name: copy.filters.label });
    this.reset = this.root.getByRole("button", { name: copy.filters.reset });
    this.firstYear = this.root.getByRole("slider", { name: copy.filters.years.first });
    this.lastYear = this.root.getByRole("slider", { name: copy.filters.years.last });
    this.profiles = new AutocompleteField(
      this.root.getByRole("combobox", { name: filterCopy.kind.profiles }),
    );
    this.manufacturers = new AutocompleteField(
      this.root.getByRole("combobox", { name: filterCopy.kind.manufacturers }),
    );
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

export class StatusStatisticsPage extends PageObjectModel {
  url = "/statistics/status";
  title = pageTitle(copy.metadata.status.title);
  filtersButton = this.page.getByRole("button", { name: copy.filters.action });
  filterSheet = new StatisticsFilterSheet(this.page);
  empty = this.page.getByRole("heading", { name: copy.status.empty });

  /** Opens the page with only the given filters and grouping applied. */
  async gotoFiltered(filters: StatisticsFilters & { groupBy?: StatisticsGroupBy }) {
    const search = new URLSearchParams(
      Object.entries(filters).map(([key, value]) => [key, JSON.stringify(value)]),
    );
    await this.page.goto(`${this.url}?${search}`);
    await expect(this.page).toHaveTitle(this.title);
  }

  async openFilters() {
    await this.filtersButton.click();
    await this.filterSheet.root.waitFor();
  }

  /** The number of sets the status totals give for a status. */
  getStatusCount(status: KeysetStatus) {
    return this.page
      .getByRole("term")
      .filter({ hasText: copy.statusLabels[status] })
      .locator("xpath=following-sibling::dd[1]");
  }

  getGroups(groupBy: StatisticsGroupBy) {
    return this.page.getByRole("table", { name: copy.status.groups.caption(groupBy) });
  }

  /** The breakdown's page range, such as "1–10 of 1,001". */
  getGroupRange(first: number, last: number, total: number) {
    return this.main.getByText(tableCopy.pagination.range(first, last, total), { exact: true });
  }

  /** The total the breakdown gives for a group, such as a profile's name. */
  getGroupTotal(groupBy: StatisticsGroupBy, value: string) {
    return this.getGroups(groupBy)
      .getByRole("row")
      .filter({ has: this.page.getByRole("cell", { name: value, exact: true }) })
      .getByRole("cell")
      .last();
  }
}
