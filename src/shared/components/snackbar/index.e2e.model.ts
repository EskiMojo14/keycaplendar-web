import { ComponentObjectModel } from "#e2e/fixtures/base";

export class Snackbar extends ComponentObjectModel {
  notifications = this.page.getByRole("region", { name: "Notifications" });
  surface = this.notifications.locator('.snackbar[popover="manual"]');
  dismissButton = this.surface.getByRole("button", { name: "Dismiss notification" });

  getMessage(text: string | RegExp) {
    return this.surface.getByText(text, { exact: true });
  }

  getAction(name: string) {
    return this.surface.getByRole("button", { name, exact: true });
  }
}
