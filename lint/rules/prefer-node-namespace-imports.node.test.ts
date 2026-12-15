import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

ruleTester.run("prefer-node-namespace-imports", project.rules["prefer-node-namespace-imports"], {
  valid: [
    { code: code.ts`import * as fs from "node:fs";` },
    { code: code.ts`import * as fs from "node:fs/promises";` },
    { code: code.ts`import type * as fs from "node:fs";`, filename: "example.ts" },
    { code: code.ts`import "node:fs";` },
    { code: code.ts`import { readFile } from "other-package";` },
  ],
  invalid: [
    {
      code: code.ts`import { readFile } from "node:fs/promises";`,
      errors: [{ messageId: "useNamespace" }],
    },
    {
      code: code.ts`import { readFile, writeFile } from "node:fs/promises";`,
      errors: [{ messageId: "useNamespace" }, { messageId: "useNamespace" }],
    },
    {
      code: code.ts`import path from "node:path";`,
      errors: [{ messageId: "useNamespace" }],
    },
    {
      code: code.ts`import type { Stats } from "node:fs";`,
      filename: "example.ts",
      errors: [{ messageId: "useNamespace" }],
    },
    {
      code: code.ts`import fs, * as promises from "node:fs";`,
      errors: [{ messageId: "useNamespace" }],
    },
  ],
});
