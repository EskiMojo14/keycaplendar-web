import { code } from "#/utils";
import project from "#lint/project-plugin";
import { ruleTester } from "#lint/rule-tester";

const filename = "/project/src/routes/statistics/-copy.tsx";

ruleTester.run("prefer-shared-intl", project.rules["prefer-shared-intl"], {
  valid: [
    {
      code: code.ts`
        import { integer } from "#/shared/lib/intl/numbers";
        integer.format(count);
      `,
      filename,
    },
    {
      code: code.ts`new Intl.Segmenter(undefined, { granularity: "grapheme" });`,
      filename,
    },
    { code: code.ts`new Intl.PluralRules("en-GB");`, filename },
    { code: code.ts`const options: Intl.NumberFormatOptions = {};`, filename },
    {
      code: code.ts`export const integer = new Intl.NumberFormat("en-GB");`,
      filename: "/project/src/shared/lib/intl/numbers.ts",
    },
    {
      code: code.ts`new Intl.NumberFormat("en-GB");`,
      filename: "/project/src/routes/statistics/index.browser.test.tsx",
    },
    {
      code: code.ts`new Intl.NumberFormat("en-GB");`,
      filename: "/project/src/shared/components/slider/index.stories.tsx",
    },
    {
      code: code.ts`new Intl.NumberFormat("en-GB");`,
      filename: "/project/scripts/seed.ts",
    },
  ],
  invalid: [
    ...["NumberFormat", "DateTimeFormat", "ListFormat", "Collator"].map((constructor) => ({
      code: `new Intl.${constructor}("en-GB");`,
      filename,
      errors: [{ messageId: "preferSharedInstance" }],
    })),
    {
      code: code.ts`Intl.DateTimeFormat("en-GB").format(date);`,
      filename,
      errors: [{ messageId: "preferSharedInstance" }],
    },
    ...["toLocaleString", "toLocaleDateString", "toLocaleTimeString"].map((method) => ({
      code: `value.${method}("en-GB");`,
      filename,
      errors: [{ messageId: "preferSharedFormatter" }],
    })),
    {
      code: code.ts`names.toSorted((a, b) => a.localeCompare(b, "en-GB"));`,
      filename,
      errors: [{ messageId: "preferSharedCollator" }],
    },
  ],
});
