import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class UpdatesPage extends PageObjectModel {
  url = "/updates";
  title = pageTitle(copy.title);
  /** Links to each post, newest first. */
  posts = this.main.getByRole("listitem").getByRole("link");
}
