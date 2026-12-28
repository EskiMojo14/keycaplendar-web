import { ComponentObjectModel } from "#e2e/fixtures/base";

/** The privacy policy or terms of service. */
export class LegalPage extends ComponentObjectModel {
  paragraphs = this.main.getByRole("paragraph");
}
