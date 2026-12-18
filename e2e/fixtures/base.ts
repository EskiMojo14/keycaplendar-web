import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

interface NavigationOptions extends NonNullable<Parameters<Page["goto"]>[1]> {
  /** Set to `false` when the navigation is expected to redirect elsewhere. */
  expectTitle?: boolean;
}

interface TabParent {
  tabs: Locator;
}

class ObjectModel {
  protected readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }
}

export class ComponentObjectModel extends ObjectModel {
  main = this.page.getByRole("main");
  documentElement = this.page.locator("html");
}

export abstract class PageObjectModel extends ComponentObjectModel {
  abstract url: string;
  abstract title: string | RegExp;

  async goto({ expectTitle = true, ...options }: NavigationOptions = {}) {
    const response = await this.page.goto(this.url, options);

    if (expectTitle) await expect(this.page).toHaveTitle(this.title);

    return response;
  }

  matchesUrl(url: URL) {
    return url.pathname === this.url;
  }
}

export abstract class TabObjectModel<Parent extends TabParent> extends ComponentObjectModel {
  readonly parent: Parent;
  abstract url: string;
  abstract tabName: string;

  constructor(page: Page, parent: Parent) {
    super(page);
    this.parent = parent;
  }

  matchesUrl(url: URL) {
    return url.pathname === this.url;
  }

  get tabLink() {
    return this.parent.tabs.getByRole("tab", { name: this.tabName });
  }

  get tabPanel() {
    return this.page.getByRole("tabpanel", { name: this.tabName, includeHidden: true });
  }

  protected async expectSelected() {
    await expect(this.tabLink).toHaveAttribute("aria-selected", "true", { timeout: 15_000 });
  }

  async select() {
    await test.step(`Select ${this.tabName} tab`, async () => {
      await this.tabLink.click();
      await expect(this.page).toHaveURL((url) => this.matchesUrl(url), { timeout: 15_000 });
      await this.expectSelected();
      await expect(this.tabPanel).toBeVisible({ timeout: 15_000 });
    });
  }
}
