import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class UpdatesPage extends PageObjectModel {
  url = "/updates";
  title = pageTitle(copy.title);
  /** Links to each post, newest first. The footer after them has lists of its own. */
  posts = this.main.getByRole("list").first().getByRole("link");
}
