import { expect } from "@playwright/test";

import type { StatisticsGroupBy, TimelineCategory } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import type { StatisticsFilters } from "#/routes/statistics/-queries";
import { StatisticsFilterSheet } from "#/routes/statistics/route.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

export class TimelineStatisticsPage extends PageObjectModel {
  url = "/statistics/timelines";
  title = pageTitle(copy.metadata.timelines.title);

  /** Opens the page with only the given filters applied. */
  async gotoFiltered(filters: StatisticsFilters) {
    const search = new URLSearchParams(
      Object.entries(filters).map(([key, value]) => [key, JSON.stringify(value)]),
    );
    await this.page.goto(`${this.url}?${search}`);
    await expect(this.page).toHaveTitle(this.title);
  }

  filtersButton = this.page.getByRole("button", { name: copy.filters.action });
  filterSheet = new StatisticsFilterSheet(this.page);

  async openFilters() {
    await this.filtersButton.click();
    await this.filterSheet.root.waitFor();
  }

  /** Counts group buys or interest checks, from the filter sheet. */
  async chooseTimeline(category: TimelineCategory) {
    await this.openFilters();
    await this.filterSheet.getTimeline(category).click();
  }

  /** The total under the months card's heading, such as "3 sets". */
  getMonthsTotal(category: TimelineCategory) {
    return this.main
      .getByRole("heading", { name: copy.timelines.months.heading(category) })
      .locator("xpath=following-sibling::p[1]");
  }

  /** Switches the breakdown to its one-month table. */
  async showBreakdownTable(groupBy: StatisticsGroupBy) {
    await this.main
      .locator(".timeline-statistics__card")
      .filter({
        has: this.page.getByRole("heading", { name: copy.timelines.breakdown.heading(groupBy) }),
      })
      .getByRole("button", { name: copy.timelines.breakdown.views.options.table.label })
      .click();
  }

  /** The one-month table, for a month such as "March 2023". */
  getMonthTable(category: TimelineCategory, groupBy: StatisticsGroupBy, month: string) {
    return this.main.getByRole("table", {
      name: copy.timelines.breakdown.caption(category, groupBy, month),
    });
  }

  /** The sets a group has in the one-month table. */
  getMonthSets(
    category: TimelineCategory,
    groupBy: StatisticsGroupBy,
    month: string,
    group: string,
  ) {
    return this.getMonthTable(category, groupBy, month)
      .getByRole("row")
      .filter({ has: this.page.getByRole("cell", { name: group, exact: true }) })
      .getByRole("cell")
      .nth(1);
  }
}
