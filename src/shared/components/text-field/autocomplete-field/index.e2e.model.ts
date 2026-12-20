import { expect } from "@playwright/test";
import type { Locator } from "@playwright/test";

import { ComponentObjectModel } from "#e2e/fixtures/base";

/**
 * An autocomplete field. Its listbox renders only the options near its scroll position, so
 * find an option by typing ({@link choose}) or scrolling ({@link scrollToOption}) rather than
 * expecting every option to be in the DOM.
 */
export class AutocompleteField extends ComponentObjectModel {
  readonly combobox: Locator;
  readonly listbox: Locator;

  constructor(combobox: Locator) {
    super(combobox.page());
    this.combobox = combobox;
    // The popup renders beside the input, so the closest ancestor with a listbox is this field.
    this.listbox = combobox
      .locator("xpath=ancestor::*[descendant::*[@role='listbox']][1]")
      .getByRole("listbox");
  }

  getOption(name: string) {
    return this.listbox.getByRole("option", { name, exact: true });
  }

  getGroup(name: string) {
    return this.listbox.getByRole("group", { name, exact: true });
  }

  /** Types `query` to narrow the open list. */
  async search(query: string) {
    await this.combobox.click();
    // Clear first: filling the text the field already shows would not change its value.
    await this.combobox.clear();
    await this.combobox.fill(query);
    await expect(this.listbox).toBeVisible();
  }

  /** Selects or, in a multiple field, toggles the option labelled `name`. */
  async choose(name: string) {
    await this.search(name);
    await this.getOption(name).click();
  }

  /**
   * Scrolls the open list from the top until `target` renders. Returns `false` when the end of
   * the list is reached without rendering it, so absence checks cover the whole list.
   */
  async scrollToOption(target: Locator) {
    await expect(this.listbox).toBeVisible();
    await this.listbox.evaluate((element) => element.scrollTo({ top: 0 }));
    for (let reachedEnd = false; ;) {
      if (await target.count()) return true;
      if (reachedEnd) return false;
      reachedEnd = await this.listbox.evaluate(async (element) => {
        const atEnd = element.scrollTop + element.clientHeight >= element.scrollHeight - 1;
        element.scrollBy({ top: element.clientHeight });
        // Let the virtualizer render the rows that scrolled into view.
        await new Promise((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(resolve));
        });
        return atEnd;
      });
    }
  }
}
