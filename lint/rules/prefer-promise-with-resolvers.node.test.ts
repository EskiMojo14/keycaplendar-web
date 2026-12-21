import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

// A TypeScript filename lets the cases use type arguments.
const filename = "/project/src/shared/lib/promises.ts";
const preferDelay = [{ preferDelay: true }];

ruleTester.run("prefer-promise-with-resolvers", project.rules["prefer-promise-with-resolvers"], {
  valid: [
    { code: code.ts`await new Promise(requestAnimationFrame);`, filename },
    { code: code.ts`await new Promise((resolve) => setTimeout(resolve, 100));`, filename },
    {
      code: code.ts`
        const { promise, resolve } = Promise.withResolvers<void>();
        image.addEventListener("load", () => resolve(), { once: true });
      `,
      filename,
    },
    { code: code.ts`const pending = new Promise(executor);`, filename },
    { code: code.ts`await delay(100);`, options: preferDelay, filename },
    {
      code: code.ts`await new Promise((resolve) => requestAnimationFrame(resolve));`,
      options: preferDelay,
      filename,
    },
  ],
  invalid: [
    {
      code: code.ts`
        const loaded = new Promise<void>((resolve, reject) => {
          image.addEventListener("load", () => resolve(), { once: true });
          image.addEventListener("error", reject, { once: true });
        });
      `,
      filename,
      errors: [{ messageId: "preferWithResolvers" }],
    },
    {
      code: code.ts`mock.mockReturnValue(new Promise(() => {}));`,
      filename,
      errors: [{ messageId: "preferWithResolvers" }],
    },
    {
      code: code.ts`
        const loaded = new Promise(function (resolve) {
          image.onload = resolve;
        });
      `,
      filename,
      errors: [{ messageId: "preferWithResolvers" }],
    },
    {
      code: code.ts`await new Promise((resolve) => setTimeout(resolve, 100));`,
      options: preferDelay,
      filename,
      errors: [{ messageId: "preferDelay" }],
    },
    {
      code: code.ts`
        await new Promise<void>((resolve) => {
          window.setTimeout(() => resolve(), 100);
        });
      `,
      options: preferDelay,
      filename,
      errors: [{ messageId: "preferDelay" }],
    },
  ],
});
