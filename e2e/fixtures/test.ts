import { defineNetworkFixture } from "@msw/playwright";
import type { NetworkFixture } from "@msw/playwright";
import type {
  BrowserContext,
  Locator,
  Page,
  PlaywrightTestArgs,
  TestFixture,
} from "@playwright/test";
import { expect as baseExpect, test as playwrightTest } from "@playwright/test";

interface CookieAssertionOptions {
  timeout?: number;
}

interface AriaStateMatcherContext {
  isNot: boolean;
}

async function assertAriaState(
  this: AriaStateMatcherContext,
  locator: Locator,
  attribute: "aria-pressed" | "aria-expanded",
  stateName: "pressed" | "expanded",
) {
  await baseExpect(locator).toBeAttached();

  let actual: string | null = null;
  let matched = false;
  try {
    const assertion = baseExpect.poll(async () => {
      actual = await locator.getAttribute(attribute);
      return actual === "true";
    });
    await (this.isNot ? assertion.not : assertion).toBe(true);
    matched = true;
  } catch (error) {
    if (!(error instanceof Error) || !("matcherResult" in error)) throw error;
  }
  const pass = this.isNot ? !matched : matched;
  const expected = this.isNot ? "not " : "";
  return {
    pass,
    message: () =>
      `Expected ${locator.toString()} ${expected}to be ${stateName}; received ${attribute}=${JSON.stringify(actual)}.`,
  };
}

export const expect = baseExpect.extend({
  async toHaveCookie(
    context: BrowserContext,
    name: string,
    value?: string,
    options?: CookieAssertionOptions,
  ) {
    let actual: Array<string> = [];
    let matched = false;
    try {
      const assertion = baseExpect.poll(
        async () => {
          actual = (await context.cookies())
            .filter((cookie) => cookie.name === name)
            .map((cookie) => cookie.value);
          return value === undefined ? actual.length > 0 : actual.includes(value);
        },
        { timeout: options?.timeout },
      );
      await (this.isNot ? assertion.not : assertion).toBe(true);
      matched = true;
    } catch (error) {
      if (!(error instanceof Error) || !("matcherResult" in error)) throw error;
    }
    const pass = this.isNot ? !matched : matched;
    return {
      pass,
      message: () =>
        `${this.utils.matcherHint("toHaveCookie", undefined, undefined, { isNot: this.isNot })}\n\n` +
        `Cookie: ${this.utils.printExpected(name)}\n` +
        (value === undefined ? "" : `Expected value: ${this.utils.printExpected(value)}\n`) +
        `Received values: ${this.utils.printReceived(actual)}`,
    };
  },
  toBePressed(locator: Locator) {
    return assertAriaState.call(this, locator, "aria-pressed", "pressed");
  },
  toBeExpanded(locator: Locator) {
    return assertAriaState.call(this, locator, "aria-expanded", "expanded");
  },
});

interface GlobalOptions {
  /**
   * Whether `goto` and `reload` on the test context's pages wait for the
   * application to hydrate. Disable it for documents the application does not
   * render, such as static fixtures.
   */
  waitForHydration: boolean;
}

interface GlobalFixtures {
  testStack: AsyncDisposableStack;
  network: NetworkFixture;
  externalImages: void;
}

/** Waits until the application's document has hydrated. */
export async function waitForHydration(page: Page) {
  await page.locator("html[data-hydrated]").waitFor({ state: "attached" });
}

// Clicks before hydration either do nothing or load links as new documents,
// which the server renders out of reach of browser mocks.
function waitForHydrationAfterLoad(page: Page, origin: string) {
  async function afterLoad<Result>(load: Promise<Result>) {
    const result = await load;
    if (new URL(page.url()).origin === origin) await waitForHydration(page);
    return result;
  }
  const goto = page.goto.bind(page);
  const reload = page.reload.bind(page);
  page.goto = (...args) => afterLoad(goto(...args));
  page.reload = (...args) => afterLoad(reload(...args));
}

const localHostnames = new Set(["127.0.0.1", "localhost"]);
const imagePathname = /\.(?:avif|gif|jpe?g|png|svg|webp)$/i;

export const test = playwrightTest.extend<GlobalFixtures & GlobalOptions>({
  waitForHydration: [true, { option: true }],
  context: async ({ context, baseURL, waitForHydration: shouldWait }, provide) => {
    if (shouldWait && baseURL) {
      const { origin } = new URL(baseURL);
      for (const page of context.pages()) waitForHydrationAfterLoad(page, origin);
      context.on("page", (page) => waitForHydrationAfterLoad(page, origin));
    }
    await provide(context);
  },
  // Seeded keysets use images on third-party hosts, and a slow host delays
  // the page's load event. Serve a local image for them instead.
  externalImages: [
    async ({ context }, provide) => {
      await context.route(
        (url) => !localHostnames.has(url.hostname) && imagePathname.test(url.pathname),
        (route) => route.fulfill({ path: "test/common/fixtures/kat-lich.png" }),
      );
      await provide();
    },
    { auto: true },
  ],
  // oxlint-disable-next-line no-empty-pattern
  testStack: async ({}, provide) => {
    await using stack = new AsyncDisposableStack();
    await provide(stack);
  },
  network: async ({ context }, provide) => {
    const network = defineNetworkFixture({ context });
    await network.enable();
    await provide(network);
    await network.disable();
  },
});

type PageModelConstructor<Model> = new (page: Page) => Model;
type PageModelMap<Instances extends object> = {
  [K in keyof Instances]: PageModelConstructor<Instances[K]>;
};

export function createTest<Instances extends object>(pageModels: PageModelMap<Instances>) {
  const fixtures = Object.fromEntries(
    Object.entries<PageModelConstructor<unknown>>(pageModels).map(
      ([name, PageModel]): [string, TestFixture<unknown, PlaywrightTestArgs>] => [
        name,
        async ({ page }, provide) => {
          await provide(new PageModel(page));
        },
      ],
    ),
  );

  // Object.fromEntries erases the mapped fixture names and instance types.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return test.extend<Instances>(fixtures as never);
}
