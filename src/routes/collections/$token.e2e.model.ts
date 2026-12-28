import type { Page } from "@playwright/test";

import * as creatorCopy from "#/routes/(keysets)/-components/collection-creator/copy";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { PageObjectModel } from "#e2e/fixtures/base";

/** The public page for a collection, opened from its share link. */
export class SharedCollectionPage extends PageObjectModel {
  readonly url: string;
  readonly title: string;

  constructor(page: Page, { shareUrl, name }: { shareUrl: string; name: string }) {
    super(page);
    // Share links always point to the production site.
    this.url = new URL(shareUrl).pathname;
    this.title = pageTitle(name);
  }

  getCreator(name: string) {
    return this.main.getByText(creatorCopy.createdBy(name), { exact: true });
  }

  getKeyset(name: string) {
    return this.main.getByRole("article", { name, exact: true });
  }
}
