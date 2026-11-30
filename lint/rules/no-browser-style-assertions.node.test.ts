import project from "#lint/project-plugin.js";
import { ruleTester } from "#lint/rule-tester.ts";

ruleTester.run("no-browser-style-assertions", project.rules["no-browser-style-assertions"], {
  valid: [
    {
      code: "expect(button).toBeVisible();",
      filename: "/project/src/shared/button.browser.test.tsx",
    },
    {
      code: "expect(button).toHaveClass('active');",
      filename: "/project/src/shared/button.node.test.ts",
    },
  ],
  invalid: [
    {
      code: "expect(button).toHaveClass('active');",
      filename: "/project/src/shared/button.browser.test.tsx",
      errors: [{ messageId: "assertBehavior" }],
    },
    {
      code: "expect(button).toHaveStyle({ color: 'red' });",
      filename: "/project/e2e/button.e2e.test.ts",
      errors: [{ messageId: "assertBehavior" }],
    },
  ],
});
