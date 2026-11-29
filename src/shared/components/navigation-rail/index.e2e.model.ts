import { ComponentObjectModel } from "#e2e/fixtures/base";

export class NavigationBar extends ComponentObjectModel {
  navigation = this.page.getByRole("navigation", { name: "", exact: true });

  getLink(name: string | RegExp) {
    return this.navigation.getByRole("link", { name, exact: true });
  }
}
