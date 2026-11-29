import { ComponentObjectModel } from "#e2e/fixtures/base";

export class AppBar extends ComponentObjectModel {
  banner = this.page.getByRole("banner");
  title = this.banner.getByRole("heading", { level: 1 });
  accountLink = this.banner.getByRole("link", { name: "Account" });
  accountButton = this.banner.getByRole("button", { name: "Account" });
  signOut = this.page.getByRole("menuitem", { name: "Sign out" });
}
