import { ComponentObjectModel } from "#e2e/fixtures/base";

export class ManageBack extends ComponentObjectModel {
  link = this.page.getByRole("link", { name: "Back to Manage" });
}
