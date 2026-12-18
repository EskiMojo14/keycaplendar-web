# Production copy

Keep application-authored text shown or announced to users in a copy module
near the route or component that uses it. This includes page titles, labels,
placeholders, errors, and accessibility announcements. Keep functions for
messages with dynamic values in the copy module too.
Group related copy in nested objects where that makes the relationship clear,
such as labels, descriptions, and confirmation messages for an action.

Write production copy in British English, including spelling and
locale-sensitive formatting. Use `en-GB` for dates, times, and numbers.
Use the Oxford comma in lists of three or more items.
Spell the application name `KeycapLendar`, with a capital L, in copy and
documentation. Lowercase is reserved for identifiers such as domains.
`test/node/application-name.node.test.ts` fails on any other casing in tracked
files.
For English lists formatted with `Intl.ListFormat`, use `en-US` with the long
style to include the comma and spell out `and` or `or`.
Keep the tone warm and light-hearted where appropriate, rather than formally
professional. Labels, validation, and consequential warnings should remain
clear and direct.

When a form has required fields marked with an asterisk, do not label its other
fields as optional. The lack of an asterisk already communicates that those
fields are optional.

When an example adequately communicates an input format, use the example alone
in help text instead of also describing the format.

For count-dependent wording, use `pluralise` from `#/utils`. Pass a tuple
containing the numeric count and singular form; the default plural appends
`s`. Supply the plural form explicitly when needed. The tuple selects the
word but does not print the count, so interpolate the formatted count separately:

```ts
import { pluralise } from "#/utils";

const formattedCount = count.toLocaleString("en-GB");
const summary = pluralise`Top ${formattedCount} ${[count, "match", "matches"]}`;
```

Routes use a `-copy.ts` or `-copy.tsx` module so TanStack Router does not treat
it as a route. Components use a nearby `copy.ts` or `copy.tsx` module, including
components in a route's `-components/` directory.
For example, the [explore copy](<../src/routes/(keysets)/(explore)/-copy.tsx>) groups tab
labels with their presentation metadata.

Tests and Storybook stories may use their own examples, but authored example
copy follows the same British English spelling, formatting, and punctuation.
This convention does not apply to developer diagnostics, technical identifiers,
or content supplied by users or services.
