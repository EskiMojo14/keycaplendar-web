import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

ruleTester.run("prefer-directory-imports", project.rules["prefer-directory-imports"], {
  valid: [
    { code: code.ts`import { Button } from "./button";` },
    { code: code.ts`import { Carousel } from "package/carousel.js";` },
    { code: code.ts`import styles from "./button.css";` },
  ],
  invalid: [
    {
      code: code.ts`import { Button } from "./button.ts";`,
      output: code.ts`import { Button } from "./button";`,
      errors: [{ messageId: "preferDirectory" }],
    },
    {
      code: code.ts`import { Button } from "./index.tsx";`,
      output: code.ts`import { Button } from ".";`,
      errors: [{ messageId: "preferDirectory" }],
    },
    {
      code: code.ts`export * from "#/shared/components/index";`,
      output: code.ts`export * from "#/shared/components";`,
      errors: [{ messageId: "preferDirectory" }],
    },
    {
      code: code.ts`const module = import("../shared/button.js");`,
      output: code.ts`const module = import("../shared/button");`,
      errors: [{ messageId: "preferDirectory" }],
    },
    {
      code: code.ts`type Button = import("./button.ts").Button;`,
      output: code.ts`type Button = import("./button").Button;`,
      filename: "/project/example.ts",
      errors: [{ messageId: "preferDirectory" }],
    },
  ],
});
