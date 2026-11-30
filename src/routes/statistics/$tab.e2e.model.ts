import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class StatisticsPage extends PageObjectModel {
  url = "/statistics/summary";
  title = pageTitle(copy.metadata.summary.title);
  tabs = this.page.getByRole("navigation", { name: "Statistics views" });
}
