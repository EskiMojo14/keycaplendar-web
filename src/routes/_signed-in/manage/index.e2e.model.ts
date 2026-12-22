import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

import * as copy from "./-copy";

export class ManagePage extends PageObjectModel {
  url = "/manage";
  title = pageTitle(copy.title);
  dataLink = this.page.getByRole("link", {
    name: copy.editorList.destinations.data.title,
    exact: true,
  });
  reviewLink = this.page.getByRole("link", {
    name: copy.editorList.destinations.review.title,
    exact: true,
  });
  usersLink = this.page.getByRole("link", {
    name: copy.adminList.destinations.users.title,
    exact: true,
  });
}
