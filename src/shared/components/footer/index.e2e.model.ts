import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./copy";

export class SiteFooter extends ComponentObjectModel {
  footer = this.page.getByRole("contentinfo");
  privacy = this.footer.getByRole("link", { name: copy.legal.privacy });
  terms = this.footer.getByRole("link", { name: copy.legal.terms });
}
