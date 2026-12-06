import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

ruleTester.run("prefer-directory-imports", project.rules["prefer-directory-imports"], {
  valid: [
    { code: 'import { Button } from "./button";' },
    { code: 'import { Carousel } from "package/carousel.js";' },
    { code: 'import styles from "./button.css";' },
  ],
  invalid: [
    {
      code: 'import { Button } from "./button.ts";',
      output: 'import { Button } from "./button";',
      errors: [{ messageId: "preferDirectory" }],
    },
    {
      code: 'import { Button } from "./index.tsx";',
      output: 'import { Button } from ".";',
      errors: [{ messageId: "preferDirectory" }],
    },
    {
      code: 'export * from "#/shared/components/index";',
      output: 'export * from "#/shared/components";',
      errors: [{ messageId: "preferDirectory" }],
    },
    {
      code: 'const module = import("../shared/button.js");',
      output: 'const module = import("../shared/button");',
      errors: [{ messageId: "preferDirectory" }],
    },
    {
      code: 'type Button = import("./button.ts").Button;',
      output: 'type Button = import("./button").Button;',
      filename: "/project/example.ts",
      errors: [{ messageId: "preferDirectory" }],
    },
  ],
});
