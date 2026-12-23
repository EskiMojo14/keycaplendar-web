import * as copy from "#/routes/statistics/-copy";
import { DurationStatisticsPage } from "#/routes/statistics/duration/index.e2e.model";
import { pageTitle } from "#/shared/lib/metadata/copy";

export class VendorStatisticsPage extends DurationStatisticsPage {
  override url = "/statistics/vendors";
  override title = pageTitle(copy.metadata.vendors.title);

  regionsCard = this.main
    .locator(".card")
    .filter({ has: this.page.getByRole("heading", { name: copy.vendors.regions.heading }) });

  regionTable = this.main.getByRole("table", { name: copy.vendors.regions.caption });
  vendorTable = this.main.getByRole("table", { name: copy.vendors.top.caption });

  /** Shows every region in a table rather than a chart. */
  async showRegionTable() {
    await this.regionsCard
      .getByRole("button", { name: copy.vendors.views.options.table.label })
      .click();
  }

  /** The cells of a region's or vendor's row in its table: its name, sets, then vendors or regions. */
  getRowCells(table: "region" | "vendor", name: string) {
    return (table === "region" ? this.regionTable : this.vendorTable)
      .getByRole("row")
      .filter({ has: this.page.getByRole("cell", { name, exact: true }) })
      .getByRole("cell");
  }
}
