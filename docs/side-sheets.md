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

References: [MD3 side sheets](https://m3.material.io/components/side-sheets/overview)
and [Kyra Labs side sheets](https://m3e.kyralabs.dev/components/side-sheet/).
