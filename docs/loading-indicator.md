# Expressive loading indicator

`LoadingIndicator` implements MD3 Expressive's morphing-shape indicator for
short, indeterminate waits. Use it for loading or refreshing content that
typically takes 200ms–5s. It is separate from the circular and linear
[progress indicators](progress.md), which suit longer waits or measurable
completion. Work below 200ms generally needs no indicator.
Do not show this indicator for background refetches of cached content; see
[Background refetches](snackbars.md#background-refetches).

```tsx
import { LoadingIndicator } from "#/shared/components/loading-indicator";

<LoadingIndicator label="Loading events" />;
<LoadingIndicator label="Refreshing calendar" contained />;
<LoadingIndicator
  label="Loading calendar"
  style={{ "--md-comp-loading-indicator-size": "96px" }}
/>;
```

The caller owns the loading lifecycle, placement, completion/error announcements,
and any delay before showing the indicator. Remove it when work finishes.
Center it where content will appear rather than obscuring existing content.
Use `contained` when drawing over other content. The component doesn't implement
pull-to-refresh gestures or accept a completion value.

A visually hidden native `<progress>` without `value` exposes a named,
indeterminate progressbar. Supply an operation-specific `label`; the decorative
SVG is hidden from assistive technology and adds no keyboard stop. Announce
completion in the owning interface without moving focus.

## Centered loading placeholders

`LoadingPlaceholder` from the same module wraps the indicator in a centered
content placeholder with 24px padding and a fluid 48–96px size:

```tsx
<LoadingPlaceholder label="Loading page" />
```

The global route pending view and tab-panel Suspense boundaries share this
component and its layout styles. The placeholder fills a supplied block area
where one is available; otherwise it sizes to its content and padding.
It doesn't create its own loading lifecycle or Suspense boundary.

## Appearance and motion

- The default size is 48px; `--md-comp-loading-indicator-size` scales the indicator and
  its 38/48 active-shape proportion together. Contained indicators add padding
  of one sixth of their size (8px at 48px), scaling the shape into the remaining
  space to clear the corners without enlarging the container.
  MD3 recommends 24–240px.
- Uncontained shapes use `primary`. Contained shapes use `on-primary-container`
  over `primary-container`. The container uses the project's full-shape token,
  preserving squircle corners where supported instead of overriding the global
  shape policy to draw MD3's circular container.
- Shapes follow MD3's sequence: soft burst, nine-sided cookie, pentagon, pill,
  sunny, four-sided cookie, oval, then back to soft burst. Matched rounded-polygon
  morphs preserve the actual Material outlines rather than approximating them
  with unrelated polygons.
- Morphing and quarter turns share the resolved default spatial spring tokens.
  This intentionally follows the project's motion scheme instead of hard-coding
  Compose's spring constants. The minimum morph interval remains 650ms; a slower
  spring can finish before the next morph starts. Continuous rotation retains
  MD3's linear 4666ms cycle because a perpetual rotation has no settling endpoint.
- Reduced motion stops morphing and quarter turns, retaining the first shape
  with a slow six-second rotation. Preference changes are handled while mounted.
- Motion remains clockwise in RTL. Forced-colors mode uses system colors.

`LazyContent` uses this indicator while a popover's or sheet's code loads.

Styles load through the shared stylesheet. Storybook's
**Components / Loading indicator** includes both configurations and size limits.
Existing `Button` and `IconButton` loading states continue to use trackless
circular progress; this component does not change their appearance.

## Geometry dependency and sources

[`@kyralabs/m3e-shapes`](https://github.com/kyra-labs/m3exp-web/tree/main/packages/m3e-shapes)
1.8.0 supplies the rounded-polygon geometry, matched morphs, shared geometry
cache, and rotation-safe scaling. It's a standalone, zero-dependency TypeScript
port of AndroidX graphics-shapes and MaterialShapes, without the library's UI,
CSS, or motion packages. Its Apache-2.0 license and notices ship with the package;
no upstream code is vendored here.

Animation uses native Web Animations for the spring and CSS transforms for
rotation. A frame callback updates the SVG path from the geometry library.
Updating `d` directly works in WebKit too, where CSS `d: path(...)` isn't
supported. Animations, frame callbacks, and preference listeners are cleaned up
when the component unmounts.

- [MD3 loading specifications](https://m3.material.io/components/loading-indicator/specs)
- [MD3 loading guidelines](https://m3.material.io/components/loading-indicator/guidelines)
- [MD3 loading accessibility](https://m3.material.io/components/loading-indicator/accessibility)
- [AndroidX LoadingIndicator](https://github.com/androidx/androidx/blob/19991f2c0858aadfcb442ce02b2c8e4743c96898/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/LoadingIndicator.kt),
  the geometry port's pinned source for the shape sequence and choreography.
