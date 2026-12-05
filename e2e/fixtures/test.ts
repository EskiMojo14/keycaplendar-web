import { defineNetworkFixture } from "@msw/playwright";
import type { NetworkFixture } from "@msw/playwright";
import type { Page, PlaywrightTestArgs, TestFixture } from "@playwright/test";
import { test as playwrightTest } from "@playwright/test";

interface GlobalFixtures {
  testStack: AsyncDisposableStack;
  network: NetworkFixture;
}

export const test = playwrightTest.extend<GlobalFixtures>({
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

export { expect } from "@playwright/test";
