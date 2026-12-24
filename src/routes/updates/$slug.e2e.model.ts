import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class UpdatePage extends ComponentObjectModel {
  heading = this.main.getByRole("heading", { level: 1 });
  /** The post's compiled body, without its title and date. */
  paragraphs = this.main.getByRole("article").locator(":scope > div").getByRole("paragraph");
  back = this.page.getByRole("banner").getByRole("link", { name: copy.back });
}
