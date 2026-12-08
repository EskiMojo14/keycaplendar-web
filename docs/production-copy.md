# Production copy

Keep application-authored text shown or announced to users in a copy module
near the route or component that uses it. This includes page titles, labels,
placeholders, errors, and accessibility announcements. Keep functions for
messages with dynamic values in the copy module too.
Group related copy in nested objects where that makes the relationship clear,
such as labels, descriptions, and confirmation messages for an action.

Write production copy in British English, including spelling and
locale-sensitive formatting. Use `en-GB` for dates, times, and numbers.
Keep the tone warm and light-hearted where appropriate, rather than formally
professional. Labels, validation, and consequential warnings should remain
clear and direct.

Routes use a `-copy.ts` or `-copy.tsx` module so TanStack Router does not treat
it as a route. Components use a nearby `copy.ts` or `copy.tsx` module, including
components in a route's `-components/` directory.
For example, the [explore copy](<../src/routes/(keysets)/(explore)/-copy.tsx>) groups tab
labels with their presentation metadata.

Tests and Storybook stories may use their own examples, but authored example
copy follows the same British English spelling and formatting. This convention
does not apply to developer diagnostics, technical identifiers, or content
supplied by users or services.
