# Elevation

[Material Design 3 defines six elevation levels](https://m3.material.io/styles/elevation/tokens).
Each level expresses the distance between surfaces, not a stacking order:

| Level | Distance | Project shadow token               |
| ----- | -------- | ---------------------------------- |
| 0     | 0dp      | `--md-sys-elevation-shadow-level0` |
| 1     | 1dp      | `--md-sys-elevation-shadow-level1` |
| 2     | 3dp      | `--md-sys-elevation-shadow-level2` |
| 3     | 6dp      | `--md-sys-elevation-shadow-level3` |
| 4     | 8dp      | `--md-sys-elevation-shadow-level4` |
| 5     | 12dp     | `--md-sys-elevation-shadow-level5` |

The shared [elevation module](../src/shared/styles/elevation.css) provides
complete `box-shadow` values for these levels. These are project shadow
companions, not the numeric `md.sys.elevation.levelN` tokens themselves.
Their key and ambient shadow geometry follows
[Material Web's elevation implementation](https://github.com/material-components/material-web/blob/main/elevation/internal/_elevation.scss):
30% key shadows and 15% ambient shadows, derived from
`--md-sys-color-shadow` using `color-mix(in oklab, ...)`. Level 0 is `none`.

Storybook's **Foundations / Elevation** docs show all six shadow levels on the
same surface color, along with usage and transition examples.

The module is loaded through the shared stylesheet. Do not import it from
application JavaScript.

For SVGs or other non-rectangular, transparent surfaces, use
`--md-sys-elevation-filter-level0` through `--md-sys-elevation-filter-level5`
with `filter` instead of `box-shadow`. These use the same colors and nominal
offsets and blurs, but are approximations: `drop-shadow()` has no spread, its
blur behaves differently from `box-shadow`, and chained filters also shadow
the preceding shadow. Apply the filter to the visible surface, not a control's
unclipped hit target.

```css
.shaped-surface {
  filter: var(--md-sys-elevation-filter-level3);
}
```

```css
.raised-surface {
  box-shadow: var(--md-sys-elevation-shadow-level1);
  transition: box-shadow var(--md-sys-elevation-transition-duration)
    var(--md-sys-elevation-transition-easing);
}

.raised-surface[aria-disabled="true"] {
  box-shadow: var(--md-sys-elevation-shadow-level0);
}
```

Elevated buttons, chips, and cards rest at level 1. Rich tooltips and elevated
button, chip, and card hover use level 2; filled and tonal button hover,
selected flat filter chip hover, and filled/outlined card hover use level 1.
Disabled buttons and chips use level 0. Elevated cards retain level 1 when
their primary action is disabled, following the MD3 card tokens.
Keep the transition on the component's base rule so disabling and re-enabling
both animate.

Always transition elevation changes with `--md-sys-elevation-transition-duration`
and `--md-sys-elevation-transition-easing`, for both `box-shadow` and `filter`.
They use Material Web's timing, 280ms with the emphasized easing, because Compose's
120ms is designed mainly for touch. Spring tokens start at full speed, so a shadow
seems to appear at once. Keep the transition under reduced motion, because
a fading shadow doesn't move anything.

Choose the component's surface color separately from its shadow.
Elevation tokens do not set `z-index`, create positioning rules, or replace
surface-container color tokens. Override a shadow token on an inherited scope
when a deliberate custom shadow is needed.

## Component resting elevation

The [MD3 component elevation table](https://m3.material.io/styles/elevation/tokens#df721a00-888e-4c5e-bfe1-5d905f167aaa)
assigns the following resting levels. Hover, focus, and pressed states can use
different elevations.

| Resting level | Distance | Components                                                                                                                                                                                                                                                                                                                            |
| ------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5             | 12dp     | Not assigned as a resting level                                                                                                                                                                                                                                                                                                       |
| 4             | 8dp      | Not assigned as a resting level                                                                                                                                                                                                                                                                                                       |
| 3             | 6dp      | Date pickers; dialogs (modal); extended FAB; FAB; FAB menu (close button); search; time pickers                                                                                                                                                                                                                                       |
| 2             | 3dp      | App bar (scrolled); menu; navigation bar; rich tooltip; toolbar                                                                                                                                                                                                                                                                       |
| 1             | 1dp      | Banner; bottom sheet (modal); button (elevated); card (elevated); chips (elevated); navigation drawer (modal); side sheet (modal)                                                                                                                                                                                                     |
| 0             | 0dp      | App bar (not scrolled); buttons (filled, tonal, outlined); button groups; cards (filled, outlined); carousel; chips; dialog (full-screen); extended FAB (in navigation rail); FAB (in navigation rail); FAB menu (list items); icon buttons; list; navigation rail; segmented button; side sheet (docked); slider; split button; tabs |
