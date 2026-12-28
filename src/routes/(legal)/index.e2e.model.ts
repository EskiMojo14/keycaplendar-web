import { ComponentObjectModel } from "#e2e/fixtures/base";

/** The privacy policy or terms of service. */
export class LegalPage extends ComponentObjectModel {
  /** The compiled MDX, without the footer, which is also in `main`. */
  text = this.main.locator(".markdown-body");
}
