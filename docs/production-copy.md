# Production copy

Keep application-authored text shown or announced to users in a copy module
near the route or component that uses it. This includes page titles, labels,
placeholders, errors, and accessibility announcements. Keep functions for
messages with dynamic values in the copy module too.

Routes use a `-copy.ts` or `-copy.tsx` module so TanStack Router does not treat
it as a route. Shared components use a nearby `copy.ts` or `copy.tsx` module.
For example, the [explore copy](<../src/routes/(explore)/-copy.tsx>) groups tab
labels with their presentation metadata.

This convention does not apply to test and Storybook examples, developer
diagnostics, technical identifiers, or content supplied by users or services.
