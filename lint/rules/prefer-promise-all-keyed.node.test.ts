import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

const filename = "/project/src/shared/lib/load.ts";

ruleTester.run("prefer-promise-all-keyed", project.rules["prefer-promise-all-keyed"], {
  valid: [
    {
      code: code.ts`const { user, sets } = await promiseAllKeyed({ user: getUser(), sets: getSets() });`,
      filename,
    },
    { code: code.ts`await Promise.all([loadPalette(), loadPreview()]);`, filename },
    { code: code.ts`const pages = await Promise.all(ids.map((id) => loadPage(id)));`, filename },
    {
      code: code.ts`const [first] = await Promise.allSettled([loadPalette()]);`,
      filename,
    },
  ],
  invalid: [
    {
      code: code.ts`const [user, sets] = await Promise.all([getUser(), getSets()]);`,
      filename,
      errors: [{ messageId: "preferKeyed" }],
    },
    {
      code: code.ts`
        let user, sets;
        [user, sets] = await Promise.all([getUser(), getSets()]);
      `,
      filename,
      errors: [{ messageId: "preferKeyed" }],
    },
  ],
});
