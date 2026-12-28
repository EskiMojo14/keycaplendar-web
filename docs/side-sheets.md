# Side sheets

`SideSheet` presents secondary content beside the page at 1240px and wider,
and as a modal over a scrim below that breakpoint. The breakpoint matches the
project's laptop and desktop window sizes. It stays mounted when the viewport
changes, preserving form content and focus.

```tsx
<div className="page-and-sheet">
  <main>{/* Page content */}</main>
  <SideSheet open={open} onOpenChange={setOpen} title="Details">
    <p>Supplementary content</p>
  </SideSheet>
</div>
```

The sheet's content is an `aside` named by its title, inside the dialog. Place
the sheet beside `main` rather than in it, so both are top-level landmarks. The
`aside` is only exposed while the sheet is open.

Give the parent a definite height, a row layout and `container-type: inline-size`;
let the main content shrink with `min-inline-size: 0`. The standard sheet takes up to 400px of that row;
it does not cover or disable the page. The modal sheet uses a native dialog,
with focus containment, focus restoration, Escape and backdrop dismissal.
The backdrop fallback requires both pointer press and release outside.
The sheet's body scrolls independently; optional `actions` stay below it.
Pass `onBack` to display a back button for nested content. The close button
and native dismissal call `onOpenChange(false)`; actions own their behaviour.
Set `detached` to inset the modal sheet 16px from the top, bottom and trailing
edge, with rounded corners. It has no effect on the standard sheet.

Styling follows the supplied MD3 side-sheet specifications, using surface and
outline-variant for standard sheets and surface-container-low with a scrim for
modal sheets. Controls use the shared icon buttons and typography tokens.
Modal scroll containment is progressive enhancement in browsers that do not
support overscroll containment on non-scrolling containers. The modal leaves
56px of scrim visible on narrow windows. The standard sheet expands alongside
the page without compressing its contents, and the modal slides in from the trailing edge; reduced motion removes
the movement. Browsers without top-layer exit transitions close immediately.

Set `animateLayout` when opening the standard sheet reflows the page beside
it, such as a card grid that changes its number of columns. Opening and closing
the standard sheet then runs an element-scoped view transition on the sheet's
parent, with the `side-sheet-layout` type. The sheet reaches its final width at
once, so the new layout can be captured, and slides and fades from the trailing
edge instead. The parent's stylesheet chooses what moves: give elements a
`view-transition-name` under `:active-view-transition-type(side-sheet-layout)`,
and lift any `view-transition-scope` between them and the parent. Explore's
filter sheet does not animate its layout: from 905px its results scroll inside
a fixed-height [pane](panes.md), and Chrome draws a scoped transition's snapshots
stretched to the scroller's content height for its first frames. The pane
resizes with the sheet's width transition instead.

Rendering a sheet's content for the first time as it opens can delay the
animation. Set `preload` to render it beforehand, hidden and at low priority.
Statistics does so when the user reaches for the filters button. Explore doesn't
wait for that, because a tap gives no warning: it prepares its filter controls
once the page has loaded and the browser is idle, using `onPageIdle` from
`src/shared/lib/loading/on-page-idle.ts`. Each visit to Explore therefore also requests
the filter options. `FilterBoundary` retries options that failed while the sheet
was hidden when it opens; failures while it is open wait for the user to retry. Don't start those queries in the route loader instead: they
would stream with the page and nearly double its compressed size, which made a
throttled phone interactive about 0.65 seconds later.

Only named elements visible before or after the change are captured. Before
the transition captures the page, the sheet briefly takes its next size through
`data-side-sheet-preview`, so the page can be measured, and is restored before
anything renders. Cards that move into view from several rows away are
therefore captured as well. Others are marked `data-side-sheet-offscreen` for
the transition, which removes their names. Snapshots scroll with the parent, so
scroll anchoring is turned off inside it during the transition; otherwise the
reflow would change the scroll position and move every snapshot with it. The
sheet keeps its CSS width transition when the browser lacks element-scoped view
transitions, when reduced motion is preferred, when the sheet switches between
standard and modal, and while another view transition is active in the parent.

References: [MD3 side sheets](https://m3.material.io/components/side-sheets/overview)
and [Kyra Labs side sheets](https://m3e.kyralabs.dev/components/side-sheet/).
