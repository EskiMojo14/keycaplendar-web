import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

ruleTester.run("no-hardcoded-ui-copy", project.rules["no-hardcoded-ui-copy"], {
  valid: [
    { code: code.tsx`<button>{copy.search}</button>`, filename: "/project/src/routes/page.tsx" },
    { code: code.tsx`<button>Search</button>`, filename: "/project/src/routes/-copy.tsx" },
    { code: code.tsx`<button>Search</button>`, filename: "/project/src/routes/page.stories.tsx" },
    { code: code.tsx`<MdSymbol>search</MdSymbol>`, filename: "/project/src/routes/page.tsx" },
    { code: code.tsx`<MdSymbol>{"search"}</MdSymbol>`, filename: "/project/src/routes/page.tsx" },
    {
      code: code.tsx`<span aria-hidden="true">*</span>`,
      filename: "/project/src/routes/page.tsx",
    },
    {
      code: code.tsx`<span aria-hidden={true}>*</span>`,
      filename: "/project/src/routes/page.tsx",
    },
    {
      code: code.tsx`<span aria-hidden={"true"}>*</span>`,
      filename: "/project/src/routes/page.tsx",
    },
    { code: code.tsx`<img alt="" />`, filename: "/project/src/routes/page.tsx" },
  ],
  invalid: [
    {
      code: code.tsx`<button>Search</button>`,
      filename: "/project/src/routes/page.tsx",
      errors: [{ messageId: "useCopyModule" }],
    },
    {
      code: code.tsx`<button>{"Search"}</button>`,
      filename: "/project/src/routes/page.tsx",
      errors: [{ messageId: "useCopyModule" }],
    },
    {
      code: code.tsx`<input aria-label="Search" />`,
      filename: "/project/src/shared/component.tsx",
      errors: [{ messageId: "useCopyModule" }],
    },
    {
      code: code.tsx`<input aria-label={"Search"} />`,
      filename: "/project/src/shared/component.tsx",
      errors: [{ messageId: "useCopyModule" }],
    },
  ],
});
