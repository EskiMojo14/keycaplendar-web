import project from "#lint/project-plugin.js";
import { ruleTester } from "#lint/rule-tester.ts";

ruleTester.run("no-hardcoded-ui-copy", project.rules["no-hardcoded-ui-copy"], {
  valid: [
    { code: "<button>{copy.search}</button>", filename: "/project/src/routes/page.tsx" },
    { code: "<button>Search</button>", filename: "/project/src/routes/-copy.tsx" },
    { code: "<button>Search</button>", filename: "/project/src/routes/page.stories.tsx" },
    { code: "<MdSymbol>search</MdSymbol>", filename: "/project/src/routes/page.tsx" },
    { code: '<MdSymbol>{"search"}</MdSymbol>', filename: "/project/src/routes/page.tsx" },
    {
      code: '<span aria-hidden="true">*</span>',
      filename: "/project/src/routes/page.tsx",
    },
    {
      code: "<span aria-hidden={true}>*</span>",
      filename: "/project/src/routes/page.tsx",
    },
    {
      code: '<span aria-hidden={"true"}>*</span>',
      filename: "/project/src/routes/page.tsx",
    },
    { code: '<img alt="" />', filename: "/project/src/routes/page.tsx" },
  ],
  invalid: [
    {
      code: "<button>Search</button>",
      filename: "/project/src/routes/page.tsx",
      errors: [{ messageId: "useCopyModule" }],
    },
    {
      code: '<button>{"Search"}</button>',
      filename: "/project/src/routes/page.tsx",
      errors: [{ messageId: "useCopyModule" }],
    },
    {
      code: '<input aria-label="Search" />',
      filename: "/project/src/shared/component.tsx",
      errors: [{ messageId: "useCopyModule" }],
    },
    {
      code: '<input aria-label={"Search"} />',
      filename: "/project/src/shared/component.tsx",
      errors: [{ messageId: "useCopyModule" }],
    },
  ],
});
