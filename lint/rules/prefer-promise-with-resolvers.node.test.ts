import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

const filename = "/project/src/shared/lib/promises.ts";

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
      filename: "/project/src/shared/components/bar.stories.tsx",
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
  ],
});
