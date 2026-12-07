# Inline code snippets

Use the `code` helper from `#/utils` for authored code strings in application
code, generators, stories and tests. Its language tags provide editor
highlighting: `css`, `esquery`, `html`, `js`, `regex`, `ts` and `tsx`.

```ts
import { code } from "#/utils";

const declarations = code.css`
  color: red;
  background: blue;
`;
const stylesheet = code.css`
  .card {
    ${declarations}
  }
`;
```

The helper uses `dedent` with aligned multiline interpolations. It removes
outer indentation and leading/trailing whitespace while retaining relative
indentation, so the example produces a rule with two-space-indented
declarations. Indent snippets naturally in their surrounding code.

Escape processing is disabled to preserve regular-expression backslashes and
literal code escapes. Use actual line breaks rather than `\n` in template
source. Append a deliberate file-ending newline outside the tag.

When outer whitespace is part of a pattern's meaning, use
`code.withOptions({ trimWhitespace: false }).regex` to retain it. The language
tag remains last for editor highlighting. Options apply only to the returned
helper, and further `withOptions` calls retain its existing options.

Previously the helper used `String.raw`. When migrating a consumer, check
whether it relied on outer whitespace or leading indentation; generators should
place declarations inside an indented block rather than padding individual
declaration strings.

SQL execution uses the database client's parameterised `client.sql` tag, not
`code` or interpolated query strings. See [End-to-end testing](e2e-testing.md)
for the database fixtures.

Ordinary data, selectors, native regular-expression literals and individual
structured style values do not need tags. This convention is maintained through
agent instructions, not a custom lint rule.
