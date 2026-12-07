import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

ruleTester.run("prefer-rad-event-listeners", project.rules["prefer-rad-event-listeners"], {
  valid: [
    {
      code: code.ts`useEffect(() => { window.addEventListener('resize', update); });`,
      filename: "/project/src/shared/components/bar.tsx",
    },
    {
      code: code.ts`
        function first() { window.addEventListener("resize", update); }
        function second() { document.addEventListener("scroll", update); }
      `,
      filename: "/project/src/shared/components/bar.tsx",
    },
    {
      code: code.ts`
        window.addEventListener("resize", update);
        document.addEventListener("scroll", update);
      `,
      filename: "/project/src/shared/components/bar.browser.test.tsx",
    },
  ],
  invalid: [
    {
      code: code.ts`
        useEffect(() => {
          window.addEventListener("resize", update);
          document.addEventListener("scroll", update, true);
        });
      `,
      filename: "/project/src/shared/components/bar.tsx",
      errors: [{ messageId: "groupListeners" }, { messageId: "groupListeners" }],
    },
    {
      code: code.ts`
        window.addEventListener("resize", update);
        window.defaultView?.addEventListener("blur", update);
      `,
      filename: "/project/src/shared/lib/listeners.ts",
      errors: [{ messageId: "groupListeners" }, { messageId: "groupListeners" }],
    },
  ],
});
