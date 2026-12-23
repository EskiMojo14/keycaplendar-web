import * as copy from "#/routes/statistics/-copy";
import { DurationStatisticsPage } from "#/routes/statistics/duration/index.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";

export class ShippingStatisticsPage extends DurationStatisticsPage {
  override url = "/statistics/shipping";
  override title = pageTitle(copy.metadata.shipping.title);

  /** The count under the shipped card's heading, such as "3 sets, 67% shipped". */
  monthsSummary = this.main
    .getByRole("heading", { name: copy.shipping.months.heading })
    .locator("xpath=following-sibling::p[1]");

  /** Shown in place of the statistics when every matching set was cancelled. */
  allCancelledHeading = this.main.getByRole("heading", { name: copy.shipping.allCancelled });

  /** Measures time to ship or delay, from the filter sheet. */
  async chooseShippingMeasure(measure: keyof typeof copy.shipping.measures) {
    await this.openFilters();
    await this.filterSheet.getChoice(copy.shipping.measures[measure].label).click();
  }
}
