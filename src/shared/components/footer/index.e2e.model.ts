import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./copy";

/** Only one of the layout's and the pane's footers shows, and only the layout's is a landmark. */
export class SiteFooter extends ComponentObjectModel {
  privacy = this.page.getByRole("link", { name: copy.legal.privacy });
  terms = this.page.getByRole("link", { name: copy.legal.terms });
}
