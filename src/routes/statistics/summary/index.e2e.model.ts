import { expect } from "@playwright/test";

import * as copy from "#/routes/statistics/-copy";
import type { StatisticsFilters } from "#/routes/statistics/-queries";
import { StatisticsPage } from "#/routes/statistics/route.e2e.model";

type SummaryFigure = "sets" | "live" | "shipped" | "gbLength" | "delay";
type SummaryLink = "status" | "shipping" | "timelines";

export class SummaryStatisticsPage extends StatisticsPage {
  /** Opens the page with only the given filters applied. */
  async gotoFiltered(filters: StatisticsFilters) {
    const search = new URLSearchParams(
      Object.entries(filters).map(([key, value]) => [key, JSON.stringify(value)]),
    );
    await this.page.goto(`${this.url}?${search}`);
    await expect(this.page).toHaveTitle(this.title);
  }

  /** One of the overview's figures. */
  getFigure(figure: SummaryFigure) {
    const label = new RegExp(`^${copy.summary.figures[figure]}$`);
    return this.main.getByRole("term").filter({ hasText: label }).locator("xpath=..");
  }

  /** A figure's value, followed by any note on the sets it's taken from. */
  getFigureValues(figure: SummaryFigure) {
    return this.getFigure(figure).getByRole("definition");
  }

  /** A card's link to the tab with its full statistics. */
  getMoreLink(tab: SummaryLink) {
    return this.main.getByRole("link", { name: copy.summary.more(tab) });
  }
}
