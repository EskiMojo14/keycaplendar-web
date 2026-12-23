import { expect } from "@playwright/test";

import type { StatisticsGroupBy } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import type { KeysetStatus, StatisticsFilters } from "#/routes/statistics/-queries";
import { StatisticsFilterSheet } from "#/routes/statistics/route.e2e.model";
import * as tableCopy from "#/shared/components/data-table/copy";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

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
