import type { Page } from "@playwright/test";

import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import * as rootCopy from "#/routes/-copy";
import { copyHex } from "#/shared/components/chip/copy";
import type { Keyset } from "#/shared/lib/keysets";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { promiseAllKeyed } from "#/utils";
import { ComponentObjectModel, PageObjectModel } from "#e2e/fixtures/base";

import * as actionsCopy from "./-components/detail-actions/copy";

type DetailKeyset = Pick<Keyset, "id" | "profile" | "colorway" | "revision"> &
  Partial<Pick<Keyset, "non_default_material">>;

function tertiaryContainer(element: Element) {
  return getComputedStyle(element).getPropertyValue("--md-sys-color-tertiary-container").trim();
}

export class KeysetDetailPage extends PageObjectModel {
  readonly url: string;
  readonly title: string;
  readonly heading;
  readonly editKeyset = this.page.getByRole("link", { name: actionsCopy.editKeyset });

  constructor(page: Page, detailKeyset: DetailKeyset) {
    super(page);
    const keyset = { non_default_material: null, ...detailKeyset };
    this.url = `/keysets/${encodeURIComponent(keyset.id)}`;
    this.title = pageTitle(keysetNameCopy.name(keyset));
    this.heading = page.getByRole("heading", {
      level: 1,
      name: keysetNameCopy.name(keyset),
      exact: true,
    });
  }

  /**
   * The tertiary container colour the detail content resolves, beside the one the app shell's
   * add-keyset FAB resolves, to compare the palettes each applies.
   */
  async paletteColours() {
    return promiseAllKeyed({
      content: this.heading.evaluate(tertiaryContainer),
      shell: this.page
        .getByRole("link", { name: rootCopy.navigation.addKeyset })
        .evaluate(tertiaryContainer),
    });
  }

  getCopyHexButton(hex: string) {
    return this.page.getByRole("button", { name: copyHex(hex), exact: true });
  }

  /** Detail URLs end with a descriptive display name, which the page corrects. */
  matchesUrl(url: URL) {
    return url.pathname === this.url || url.pathname.startsWith(`${this.url}/`);
  }
}

export class KeysetDetailPages extends ComponentObjectModel {
  getKeyset(keyset: DetailKeyset) {
    return new KeysetDetailPage(this.page, keyset);
  }
}
