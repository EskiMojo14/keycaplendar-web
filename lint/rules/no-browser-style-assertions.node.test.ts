import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

ruleTester.run("no-browser-style-assertions", project.rules["no-browser-style-assertions"], {
  valid: [
    {
      code: code.ts`expect(button).toBeVisible();`,
      filename: "/project/src/shared/button.browser.test.tsx",
    },
    {
      code: code.ts`expect(button).toHaveClass('active');`,
      filename: "/project/src/shared/button.node.test.ts",
    },
  ],
  invalid: [
    {
      code: code.ts`expect(button).toHaveClass('active');`,
      filename: "/project/src/shared/button.browser.test.tsx",
      errors: [{ messageId: "assertBehavior" }],
    },
    {
      code: code.ts`expect(button).toHaveStyle({ color: 'red' });`,
      filename: "/project/e2e/button.e2e.test.ts",
      errors: [{ messageId: "assertBehavior" }],
    },
  ],
});
