import type { Page } from "@playwright/test";

import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import type { Keyset } from "#/shared/lib/keysets";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { ComponentObjectModel, PageObjectModel } from "#e2e/fixtures/base";

import * as actionsCopy from "./-components/detail-actions/copy";

type DetailKeyset = Pick<Keyset, "id" | "profile" | "colorway" | "revision"> &
  Partial<Pick<Keyset, "non_default_material">>;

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
