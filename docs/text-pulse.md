# Text pulse

Use [`TextPulse`](../src/shared/components/text-pulse/index.tsx) sparingly to draw
attention to short text. Choose the animation by what it communicates:
one-shot emphasis means "notice this", while continuous pulsing means
"work is still happening".

## One-shot emphasis

Use `once` when a deliberate user action reveals or changes something worth
noticing. Suitable candidates include a results count after applying filters,
the name of an item just added to a collection, or a newly revealed heading.
These are placement options, not a requirement to animate every update or page.

Keep emphasis local to the relevant text, and let it settle so the user can
continue reading. Each grapheme pulses once, then rests at the typography
token's fallback weight. Remounting replays the animation; only arrange a replay
for an intentional event, not an ordinary rerender, background refetch, or
incidental data change.

Search uses one-shot emphasis for its introductory heading and the "Top N
matches" summary. Clearing a search leaves the introductory heading static.
A new query replays summary emphasis; count changes from pagination or refetches
leave the updated summary static.

## Continuous pulsing

Without `once`, the animation repeats. Reserve this for a short label describing
active, indeterminate work, and remove it when that work finishes. Do not use
continuous pulsing as permanent emphasis on a heading, count, or selected item:
it can make settled content look unfinished.

Prefer the existing [loading indicator](loading-indicator.md) or
[progress indicators](progress.md) when they already communicate the operation
clearly. Do not add a pulsing label beside another animated loading treatment,
and do not introduce loading feedback for background refetches of cached content.

## Restraint and accessibility

- Emphasise one relevant phrase, not paragraphs, every item in a list, or several
  competing regions.
- Avoid pulsing persistent navigation, routine button labels, validation errors,
  or content whose change is already obvious from existing feedback.
- Use [selection typography](selection-typography.md) and `WillEmphasize` for
  selected states; a temporary pulse does not communicate lasting selection.
- Keep meaning clear without animation. Reduced motion disables pulsing and
  displays the fallback weight. Pulsing is not a substitute for an accessible
  status announcement, progress semantics, or clear success and error copy;
  the owning interface supplies those where needed.

Supply plain string children and the appropriate `token` for the surrounding
typography. The component segments graphemes, keeping combined characters and
emoji intact, and hides its animated duplicate from assistive technology.
Load its stylesheet following [stylesheet loading](stylesheet-loading.md).
