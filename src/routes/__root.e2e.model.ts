import { PageObjectModel } from "#e2e/fixtures/base";

export class NotFoundPage extends PageObjectModel {
  url = "/not/a/real/page";
  title = "Keycaplendar";
  heading = this.page.getByRole("heading", { name: "Page not found", level: 1 });
  goHome = this.page.getByRole("link", { name: "Go home" });
}
