import * as accountCopy from "#/routes/-components/account-menu/copy";
import * as updatesCopy from "#/routes/updates/-copy";
import { ComponentObjectModel } from "#e2e/fixtures/base";

export class AppBar extends ComponentObjectModel {
  banner = this.page.getByRole("banner");
  title = this.banner.getByRole("heading", { level: 1 });
  // Items in a closed menu have no accessible name, so `signIn` and `signOut` match by text.
  /** Present in every account state; `signIn` and `signOut` tell the states apart. */
  accountButton = this.banner.getByRole("button", { name: accountCopy.label, exact: true });
  /** In the account menu only while signed out. Attached, but hidden, while the menu is closed. */
  signIn = this.page
    .getByRole("menuitem", { includeHidden: true })
    .filter({ hasText: accountCopy.signIn });
  /** In the account menu only while signed in. Attached, but hidden, while the menu is closed. */
  signOut = this.page
    .getByRole("menuitem", { includeHidden: true })
    .filter({ hasText: accountCopy.signOut });
  updates = this.banner.getByRole("link", { name: updatesCopy.title, exact: true });
  deleteAccount = this.page.getByRole("menuitem", { name: accountCopy.deleteAccount });
  deleteAccountDialog = this.page.getByRole("alertdialog", { name: "Delete your account?" });

  /** The open account menu's identity group, named by the account's name and email. */
  getAccountGroup(name: string) {
    return this.page.getByRole("group", { name, exact: true });
  }
}
