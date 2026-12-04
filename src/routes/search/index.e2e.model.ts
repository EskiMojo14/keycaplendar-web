import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class SearchPage extends PageObjectModel {
  url = "/search";
  title = pageTitle(copy.metadata.title);
  search = this.page.getByRole("searchbox", { name: copy.searchLabel });
  prompt = this.page.getByRole("heading", { name: copy.emptyState.title, level: 1 });
  noResults = this.page.getByRole("heading", { name: copy.noResults.title, level: 1 });
  clear = this.page.getByRole("button", { name: "Clear search" });
}
