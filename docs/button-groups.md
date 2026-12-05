# Button groups

`ButtonGroup` composes existing `Button`, `IconButton`, and link variants. It
adds MD3 layout, shape changes, and group keyboard navigation without replacing
their native semantics, refs, ripples, tooltips, or selection handlers.

```tsx
<ButtonGroup variant="connected" size="small" shape="round" aria-label="Calendar view">
  <Button selected={view === "day"} onClick={() => setView("day")}>
    Day
  </Button>
  <Button selected={view === "week"} onClick={() => setView("week")}>
    Week
  </Button>
  <Button selected={view === "month"} onClick={() => setView("month")}>
    Month
  </Button>
</ButtonGroup>
```

## Variants and selection

- `standard` (default) hugs its contents. Pressing a control grows it by 15%
  while its immediate neighbors give up the same width. Growth is limited when
  neighbors cannot shrink safely without clipping content or overlapping 48px
  hit targets.
- `connected` spans its container with 2px gaps. Only the pressed or selected
  control changes shape; neighbors do not resize. Constrain its maximum width
  when appropriate, especially for icon-only groups.

The group defaults to `size="small"` and `shape="round"`. All five button sizes
are supported. Children inherit the group size unless explicitly overridden;
normally keep sizes consistent. Shape applies to the whole group. Density
continues to come from the existing density boundary.

Selection stays with the caller through each button's `selected` and `onClick`
props. Single selection, multiple selection, and required selection are caller
policies, not hidden group state. Use connected groups for selectable related
options, not unrelated one-shot actions. Keep their color styles consistent.
The group itself has no color prop; avoid text/standard icon styles without a
visible container.

## Measurements and motion

Standard gaps are 18/12/8/8/8px for XS/S/M/L/XL. Connected groups use 2px at
every size and at least 48px-wide controls. Resting inner corners follow the MD3
measurement diagrams: 4/8/8/16/20px; pressed inner corners are 4/4/4/12/16px.
Round groups retain round outer ends; square groups use the inner corner size.
Selected connected controls become round on all four corners, including the
outer corners of the first and last controls in square groups.

Shapes and width redistribution use the fast spatial spring. Color transitions
remain owned by the existing buttons; `WillEmphasize` owns label font-weight and
letter-spacing transitions and disables them for reduced motion.
Reduced-motion tokens make spatial changes immediate. Existing squircle styling
is preserved.

Groups remain on one line. Never wrap connected groups: outer corner radii
depend on first/last child order, not visual row position. For compact layouts,
abbreviate visible labels while preserving full accessible names, choose smaller
sizes, or place an oversized group in a padded horizontal scroller that leaves
room for focus rings and expanded hit targets. Do not clip the invisible targets
or overlap adjacent groups.

## Keyboard and accessibility

The native `fieldset` container has an implicit group role and is not a tab stop. A group label is optional;
individual controls still need meaningful accessible names. Tab retains native
navigation between controls. Left/Right arrows wrap within the group and follow
the current text direction; Home/End reach its ends. Native disabled buttons
and links without destinations are skipped by arrow navigation. `aria-disabled`
buttons stay discoverable but cannot activate.

Moving focus never changes selection. Enter/Space retain native button behavior;
links retain Enter activation and Space scrolling. Child handlers can cancel
group keyboard handling with `preventDefault()`. Nested groups and interactive
rich tooltips retain their own keyboard scope.

References: [MD3 specs](https://m3.material.io/components/button-groups/specs),
[guidelines](https://m3.material.io/components/button-groups/guidelines), and
[accessibility](https://m3.material.io/components/button-groups/accessibility).
