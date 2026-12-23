import { expect } from "@playwright/test";

import type { DurationMeasure } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import type { StatisticsFilters } from "#/routes/statistics/-queries";
import { StatisticsFilterSheet } from "#/routes/statistics/route.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

type SummaryFigure = "mean" | "median" | "mode" | "range" | "deviation";

export class DurationStatisticsPage extends PageObjectModel {
  url = "/statistics/duration";
  title = pageTitle(copy.metadata.duration.title);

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

  /** Measures GB length or the time from IC to GB, from the filter sheet. */
  async chooseMeasure(measure: keyof typeof copy.duration.measures.options) {
    await this.openFilters();
    await this.filterSheet.getChoice(copy.duration.measures.options[measure].label).click();
  }

  /** The count under the summary card's heading, such as "3 sets". */
  getSummaryTotal(measure: DurationMeasure) {
    return this.main
      .getByRole("heading", { name: copy.duration.summary.heading(measure) })
      .locator("xpath=following-sibling::p[1]");
  }

  /** One of the summary card's averages, such as its median. */
  getFigure(figure: SummaryFigure) {
    return this.main
      .getByRole("definition")
      .filter({
        has: this.page.locator("xpath=preceding-sibling::dt[1]", {
          hasText: copy.duration.summary[figure],
        }),
      })
      .first();
  }
}
