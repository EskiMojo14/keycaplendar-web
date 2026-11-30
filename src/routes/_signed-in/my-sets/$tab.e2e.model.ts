import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class MySetsPage extends PageObjectModel {
  url = "/my-sets/favorites";
  title = pageTitle(copy.metadata.favorites.title);
  tabs = this.page.getByRole("navigation", { name: "Personal set views" });
}
