import { ComponentObjectModel } from "#e2e/fixtures/base";

import * as copy from "./copy";

export class Banner extends ComponentObjectModel {
  root = this.page.getByRole("region", { name: copy.banner });

  getMessage(text: string | RegExp) {
    return this.root.getByText(text, { exact: true });
  }

  getAction(name: string) {
    return this.root.getByRole("button", { name, exact: true });
  }
}
