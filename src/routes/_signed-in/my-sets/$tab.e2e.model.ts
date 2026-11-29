import { PageObjectModel } from "#e2e/fixtures/base";

export class MySetsPage extends PageObjectModel {
  url = "/my-sets/favorites";
  title = "Keycaplendar";
  tabs = this.page.getByRole("navigation", { name: "Personal set views" });
}
