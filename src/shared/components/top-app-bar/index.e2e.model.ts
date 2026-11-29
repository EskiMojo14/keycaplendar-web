import { ComponentObjectModel } from "#e2e/fixtures/base";

export class AppBar extends ComponentObjectModel {
  banner = this.page.getByRole("banner");
  title = this.banner.getByRole("heading", { level: 1 });
}
