import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

ruleTester.run("no-direct-runtime-env", project.rules["no-direct-runtime-env"], {
  valid: [
    {
      code: code.ts`const key = import.meta.env.KEY;`,
      filename: "/project/src/shared/lib/env.ts",
    },
    {
      code: code.ts`const key = import.meta.env.KEY;`,
      filename: "/project/src/shared/lib/config.node.test.ts",
    },
    {
      code: code.ts`const key = sharedEnv.KEY;`,
      filename: "/project/src/shared/lib/config.ts",
    },
  ],
  invalid: [
    {
      code: code.ts`const key = process.env.KEY;`,
      filename: "/project/src/shared/lib/config.ts",
      errors: [{ messageId: "useValidatedEnv" }],
    },
    {
      code: code.ts`const { KEY } = import.meta.env;`,
      filename: "/project/src/routes/page.tsx",
      errors: [{ messageId: "useValidatedEnv" }],
    },
  ],
});
