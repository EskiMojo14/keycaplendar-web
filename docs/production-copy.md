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
style to include the comma and spell out `and` or `or`. The shared instances in
[Formatting values](#formatting-values) already do this.
Keep the tone warm and light-hearted where appropriate, rather than formally
professional. Labels, validation, and consequential warnings should remain
clear and direct.

Identify required fields with the form's requirement marking rather than
writing "Optional" or "Required" into supporting text. See
[Field requirements](field-requirements.md).

When an example adequately communicates an input format, use the example alone
in help text instead of also describing the format.

## Formatting values

Format values with the shared `Intl` instances in
[`src/shared/lib/intl/`](../src/shared/lib/intl/): `numbers`, `dates`, `lists`,
and `collators`. Each instance has a comment showing its output. Dates are
formatted in UTC so that the server and browser render the same day.

When no instance fits, add one there and name it after its output, such as
`monthYearShort`, rather than where it is used. The
[`project/prefer-shared-intl`](linting.md#project-specific-rules) lint rule
reports instances created elsewhere.

## Descriptions and supporting text

Add a description, subtitle, supporting text, or help text only when it tells
readers something the label, heading, control, or surrounding content doesn't
already make clear. Leave it out by default; most labels and headings stand on
their own.

Useful descriptions:

- explain a consequence that isn't visible, such as what a role lets someone
  do or that changes save without a button;
- explain an exception or a rule that changes how to read the content, such
  as sets counting once for each of their designers, or sets left out because
  a date is only known to the quarter;
- explain a dependency or next step the reader wouldn't guess, such as
  creating a colour system before adding colours;
- show an input format with an example.

Don't add descriptions that:

- restate the label or heading in other words, such as "Manage users" under
  "Users" or "Sets count in the month their group buy launched" under "Group
  buys per month";
- describe what the control visibly does, such as "Ticks every second" under
  "Show seconds";
- repeat an action that's already a button, such as "Add a vendor to record
  where keysets are sold" above an "Add a vendor" button;
- list what a legend, table, or chart already shows.

Accessible descriptions read only by assistive technology, such as a chart's
summary of its structure, are judged by what a screen reader user would
otherwise miss rather than by what sighted readers can see.

For count-dependent wording, use `pluralise` from `#/utils`. Pass a tuple
containing the numeric count and singular form; the default plural appends
`s`. Supply the plural form explicitly when needed. The tuple selects the
word but does not print the count, so interpolate the formatted count separately:

```ts
import { integer } from "#/shared/lib/intl/numbers";
import { pluralise } from "#/utils";

const formattedCount = integer.format(count);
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
