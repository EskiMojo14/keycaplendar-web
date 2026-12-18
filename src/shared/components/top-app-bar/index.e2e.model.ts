import { ComponentObjectModel } from "#e2e/fixtures/base";

export class AppBar extends ComponentObjectModel {
  banner = this.page.getByRole("banner");
  title = this.banner.getByRole("heading", { level: 1 });
  accountLink = this.banner.getByRole("link", { name: "Account", exact: true });
  accountButton = this.banner.getByRole("button", { name: "Account", exact: true });
  signOut = this.page.getByRole("menuitem", { name: "Sign out" });
  deleteAccount = this.page.getByRole("menuitem", { name: "Delete account" });
  deleteAccountDialog = this.page.getByRole("alertdialog", { name: "Delete your account?" });

  /** The open account menu's identity group, named by the account's name and email. */
  getAccountGroup(name: string) {
    return this.page.getByRole("group", { name, exact: true });
  }
}
