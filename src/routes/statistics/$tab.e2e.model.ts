import { PageObjectModel } from "#e2e/fixtures/base";

export class StatisticsPage extends PageObjectModel {
  url = "/statistics/summary";
  title = "Keycaplendar";
  tabs = this.page.getByRole("navigation", { name: "Statistics views" });
}
