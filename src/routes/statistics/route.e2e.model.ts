import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import type { Tab } from "./-constants";
import * as copy from "./-copy";

export class StatisticsPage extends PageObjectModel {
  url = "/statistics/summary";
  title = pageTitle(copy.metadata.summary.title);
  tabs = this.page.getByRole("navigation", { name: copy.tabs.label });

  getTab(tab: Tab) {
    return this.tabs.getByRole("link", { name: copy.tabs.tab[tab].label, exact: true });
  }

  getHeading(tab: Tab) {
    return this.main.getByRole("heading", { name: copy.panel[tab] });
  }
}
