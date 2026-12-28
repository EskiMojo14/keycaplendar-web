import { PageObjectModel } from "#e2e/fixtures/base";

export class NotFoundPage extends PageObjectModel {
  url = "/not/a/real/page";
  title = "KeycapLendar";
  heading = this.page.getByRole("heading", { name: "Page not found", level: 1 });
  main = this.page.getByRole("main");
  footer = this.page.getByRole("contentinfo");
  goHome = this.page.getByRole("link", { name: "Go home" });
}
