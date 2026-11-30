import project from "#lint/project-plugin.js";
import { ruleTester } from "#lint/rule-tester.ts";

ruleTester.run("no-direct-runtime-env", project.rules["no-direct-runtime-env"], {
  valid: [
    {
      code: "const key = import.meta.env.KEY;",
      filename: "/project/src/shared/lib/env.ts",
    },
    {
      code: "const key = import.meta.env.KEY;",
      filename: "/project/src/shared/lib/config.node.test.ts",
    },
    {
      code: "const key = sharedEnv.KEY;",
      filename: "/project/src/shared/lib/config.ts",
    },
  ],
  invalid: [
    {
      code: "const key = process.env.KEY;",
      filename: "/project/src/shared/lib/config.ts",
      errors: [{ messageId: "useValidatedEnv" }],
    },
    {
      code: "const { KEY } = import.meta.env;",
      filename: "/project/src/routes/page.tsx",
      errors: [{ messageId: "useValidatedEnv" }],
    },
  ],
});
