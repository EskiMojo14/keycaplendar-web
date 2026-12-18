import * as confirmCopy from "#/shared/components/confirm/copy";
import type { Role } from "#/shared/lib/auth/account";
import { pageTitle } from "#/shared/lib/metadata/copy";
import type { SortDir } from "#/shared/lib/sort";
import { expect } from "#e2e/fixtures";
import { PageObjectModel } from "#e2e/fixtures/base";

import type { SortBy } from "./-constants";
import * as copy from "./-copy";

const { userItem } = copy;

export class UsersPage extends PageObjectModel {
  url = "/manage/users";
  title = pageTitle(copy.title);
  search = this.page.getByRole("searchbox", { name: copy.searchLabel });
  list = this.page.getByRole("list", { name: copy.title });
  noResults = this.page.getByRole("heading", { name: copy.emptyState.title });
  loadError = this.page.getByRole("heading", { name: copy.list.errorTitle });
  retryLoad = this.main.getByRole("button", { name: copy.list.retry });
  loadMore = this.page.getByRole("button", { name: copy.list.loadMore });
  sortButton = this.page.getByRole("button", { name: copy.sortLabel });
  sortBy = this.page.getByRole("combobox", { name: copy.sortOptions.sortBy });
  designerRecord = this.page.getByRole("combobox", { name: userItem.designer.label });
  grantEditor = this.page.getByRole("button", {
    name: userItem.editorAccess.grant.label,
    exact: true,
  });
  removeEditor = this.page.getByRole("button", {
    name: userItem.editorAccess.remove.label,
    exact: true,
  });
  grantAdmin = this.page.getByRole("button", {
    name: userItem.adminAccess.grant.label,
    exact: true,
  });
  removeAdmin = this.page.getByRole("button", {
    name: userItem.adminAccess.remove.label,
    exact: true,
  });
  /** Cancels whichever access confirmation is open. */
  cancelConfirmation = this.page.getByRole("button", { name: "Cancel" });

  /** A user's name or email in the list. Click it to expand their details. */
  getUser(nameOrEmail: string) {
    return this.list.getByText(nameOrEmail, { exact: true });
  }

  getRoleFilter(role: Role) {
    return this.page.getByRole("button", { name: copy.roleFilters.roles[role].label, exact: true });
  }

  getSortOption(field: SortBy) {
    return this.page.getByRole("option", {
      name: copy.sortOptions.options[field].label,
      exact: true,
    });
  }

  getSortOrder(field: SortBy, direction: SortDir) {
    return this.page.getByRole("button", {
      name: copy.sortOptions.options[field].order[direction].label,
    });
  }

  getEditorToggle(name: string) {
    return this.page.getByRole("button", { name: userItem.editorAccess.label(name) });
  }

  getAdminToggle(name: string) {
    return this.page.getByRole("button", { name: userItem.adminAccess.accessibleLabel(name) });
  }

  getDesignerOption(designer: string) {
    return this.page.getByRole("option", { name: designer, exact: true });
  }

  getResetProfileButton(name: string) {
    return this.page.getByRole("button", { name: userItem.resetProfile.accessibleLabel(name) });
  }

  getResetProfileDialog(name: string) {
    const root = this.page.getByRole("alertdialog", { name: userItem.resetProfile.title(name) });
    return {
      root,
      cancel: root.getByRole("button", { name: confirmCopy.cancel }),
      confirm: root.getByRole("button", { name: userItem.resetProfile.label, exact: true }),
    };
  }

  getDeleteButton(name: string) {
    return this.page.getByRole("button", { name: userItem.delete.accessibleLabel(name) });
  }

  getDeleteDialog(name: string) {
    const root = this.page.getByRole("alertdialog", { name: userItem.delete.title(name) });
    return {
      root,
      cancel: root.getByRole("button", { name: "Cancel" }),
      confirm: root.getByRole("button", { name: userItem.delete.label, exact: true }),
    };
  }

  /**
   * Waits for the debounced search to reach the URL. Its navigation starts a
   * view transition that can swallow clicks made in the meantime.
   */
  async waitForSearchToSettle() {
    const query = await this.search.inputValue();
    await expect(this.page).toHaveURL((url) => (url.searchParams.get("query") ?? "") === query);
  }

  /** Opens the sort menu, chooses a field, and closes the menu. */
  async sortUsersBy(field: SortBy) {
    await this.waitForSearchToSettle();
    await this.sortButton.click();
    await this.sortBy.click();
    await this.getSortOption(field).click();
    await this.sortButton.click();
  }

  /** Searches for a user and expands their details. */
  async openUser(nameOrEmail: string) {
    await this.search.fill(nameOrEmail);
    await this.waitForSearchToSettle();
    await this.getUser(nameOrEmail).click();
  }

  async linkDesigner(designer: string) {
    await this.designerRecord.click();
    await this.getDesignerOption(designer).click();
  }
}
