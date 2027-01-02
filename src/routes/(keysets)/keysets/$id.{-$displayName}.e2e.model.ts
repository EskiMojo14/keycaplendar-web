import type { Locator, Page } from "@playwright/test";

import * as keysetNameCopy from "#/routes/(keysets)/-keyset-name-copy";
import * as rootCopy from "#/routes/-copy";
import * as carouselCopy from "#/shared/components/carousel/copy";
import { copyHex } from "#/shared/components/chip/copy";
import type { Keyset } from "#/shared/lib/keysets";
import { pageTitle } from "#/shared/lib/metadata/copy";
import { promiseAllKeyed } from "#/utils";
import { ComponentObjectModel, PageObjectModel } from "#e2e/fixtures/base";

import { CollectionsDialogModel } from "./-components/collections-dialog/index.e2e.model";
import * as actionsCopy from "./-components/detail-actions/copy";
import * as detailCopy from "./-components/keyset-detail/copy";
import * as resultNavigationCopy from "./-components/result-navigation/copy";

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

  readonly deleteButton = this.page.getByRole("button", { name: actionsCopy.deleteKeyset });
  readonly deleteDialog;
  readonly favouriteToggle = this.page.getByRole("button", {
    name: actionsCopy.savedSets.favourites,
    exact: true,
  });

  readonly collectionsButton = this.page.getByRole("button", {
    name: actionsCopy.collections,
    exact: true,
  });
  readonly collectionsDialog = new CollectionsDialogModel(this.page);
  readonly hiddenToggle = this.page.getByRole("button", {
    name: actionsCopy.savedSets.hidden,
    exact: true,
  });
  /** A code block in the notes, which can take focus when it's too wide to show in full. */
  readonly notesCode = this.page.locator("pre");
  readonly deletedMessage: string;
  readonly alreadyDeletedMessage: string;
  readonly restoredMessage: string;
  readonly restoreExpiredMessage: string;
  readonly undoDeletion = actionsCopy.deletion.undo;
  private readonly name: string;

  constructor(page: Page, detailKeyset: DetailKeyset) {
    super(page);
    const keyset = { non_default_material: null, ...detailKeyset };
    this.url = `/keysets/${encodeURIComponent(keyset.id)}`;
    this.name = keysetNameCopy.name(keyset);
    this.title = pageTitle(this.name);
    this.heading = page.getByRole("heading", {
      level: 1,
      name: this.name,
      exact: true,
    });
    const dialog = page.getByRole("alertdialog", { name: actionsCopy.deletion.title(this.name) });
    this.deleteDialog = {
      root: dialog,
      confirm: dialog.getByRole("button", { name: actionsCopy.deletion.confirm, exact: true }),
    };
    this.deletedMessage = actionsCopy.deletion.deleted(this.name);
    this.alreadyDeletedMessage = actionsCopy.deletion.alreadyDeleted(this.name);
    this.restoredMessage = actionsCopy.deletion.restored(this.name);
    this.restoreExpiredMessage = actionsCopy.deletion.restoreExpired(this.name);
  }

  async delete() {
    await this.deleteButton.click();
    await this.deleteDialog.confirm.click();
  }

  async openCollections() {
    await this.collectionsButton.click();
    return this.collectionsDialog;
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

  /** The link to a neighbouring keyset in the results this one was opened from. */
  getResultLink(direction: "previous" | "next", keyset: DetailKeyset) {
    const name = keysetNameCopy.name({ non_default_material: null, ...keyset });
    const label =
      direction === "next" ? resultNavigationCopy.next(name) : resultNavigationCopy.previous(name);
    return this.page
      .getByRole("navigation", { name: resultNavigationCopy.label })
      .getByRole("link", { name: label, exact: true });
  }

  /** Drags one finger from an element with real touch input, so the browser can claim the drag. */
  async swipe(from: Locator, { x = 0, y = 0 }: { x?: number; y?: number }) {
    // A view transition covers the page, so it takes any touches.
    await this.page.waitForFunction(() => !document.activeViewTransition);
    await from.scrollIntoViewIfNeeded();
    const box = await from.boundingBox();
    if (!box) throw new Error("The element to swipe from isn't visible");
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const steps = 10;
    const client = await this.page.context().newCDPSession(this.page);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [start] });
    for (let step = 1; step <= steps; step++) {
      const point = { x: start.x + (x * step) / steps, y: start.y + (y * step) / steps };
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point] });
    }
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await client.detach();
  }

  getCopyHexButton(hex: string) {
    return this.page.getByRole("button", { name: copyHex(hex), exact: true });
  }

  getOpenImageButton(index: number) {
    return this.page.getByRole("button", {
      name: detailCopy.openAdditionalImage(this.name, index),
      exact: true,
    });
  }

  /** The images carousel's visible position, such as "1 of 6". */
  getImagePosition(index: number, count: number) {
    return this.page
      .getByRole("region", { name: detailCopy.moreImages })
      .getByText(carouselCopy.position(index, count), { exact: true });
  }

  getLightbox(index: number) {
    return this.page.getByRole("dialog", {
      name: detailCopy.additionalImage(this.name, index),
      exact: true,
    });
  }

  /** Detail URLs end with a descriptive display name, which the page corrects. */
  matchesUrl(url: URL) {
    return url.pathname === this.url || url.pathname.startsWith(`${this.url}/`);
  }
}

export class KeysetDetailPages extends ComponentObjectModel {
  /** Counts the times a page heading takes focus, which is when screen readers announce it. */
  async countHeadingFocuses() {
    const counter = await this.page.evaluateHandle(() => {
      const result = { count: 0 };
      document.addEventListener("focusin", ({ target }) => {
        if (target instanceof HTMLHeadingElement) result.count++;
      });
      return result;
    });
    return () => counter.evaluate(({ count }) => count);
  }

  getKeyset(keyset: DetailKeyset) {
    return new KeysetDetailPage(this.page, keyset);
  }
}
