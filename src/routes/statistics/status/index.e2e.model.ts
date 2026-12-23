import { expect, type Page } from "@playwright/test";

import type { StatisticsGroupBy } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import type { KeysetStatus, StatisticsFilters } from "#/routes/statistics/-queries";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

class StatisticsFilterSheet {
  readonly root;
  readonly reset;
  readonly firstYear;
  readonly lastYear;

  constructor(page: Page) {
    this.root = page.getByRole("dialog", { name: copy.filters.label });
    this.reset = this.root.getByRole("button", { name: copy.filters.reset });
    this.firstYear = this.root.getByRole("slider", { name: copy.filters.years.first });
    this.lastYear = this.root.getByRole("slider", { name: copy.filters.years.last });
  }

  /** Moves both thumbs to the ends of the slider. */
  async includeEveryYear() {
    await this.firstYear.focus();
    await this.firstYear.press("Home");
    await this.lastYear.focus();
    await this.lastYear.press("End");
  }
}

export class StatusStatisticsPage extends PageObjectModel {
  url = "/statistics/status";
  title = pageTitle(copy.metadata.status.title);
  filtersButton = this.page.getByRole("button", { name: copy.filters.action });
  filterSheet = new StatisticsFilterSheet(this.page);
  totals = this.page.getByRole("table", { name: copy.status.totals.caption });
  empty = this.page.getByRole("heading", { name: copy.status.empty });

  /** Opens the page with only the given filters applied. */
  async gotoFiltered(filters: StatisticsFilters) {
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

  /** The number of sets the totals table gives for a status. */
  getStatusCount(status: KeysetStatus) {
    return this.totals
      .getByRole("row")
      .filter({
        has: this.page.getByRole("cell", { name: copy.statusLabels[status], exact: true }),
      })
      .getByRole("cell")
      .nth(1);
  }

  getGroups(groupBy: StatisticsGroupBy) {
    return this.page.getByRole("table", { name: copy.status.groups.caption(groupBy) });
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
