# Toolbars

`Toolbar` groups page actions in an MD3 Expressive docked or floating surface.
Give it an accessible name and compose existing buttons, inputs and other
controls. Icon-only controls need their own accessible names.

```tsx
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { Toolbar } from "#/shared/components/toolbar";

<Toolbar aria-label="Editing actions" variant="floating" color="vibrant">
  <IconButton aria-label="Draw" color="standard" icon={<MdSymbol>brush</MdSymbol>} />
  <IconButton aria-label="Add image" color="standard" icon={<MdSymbol>image</MdSymbol>} />
</Toolbar>;
```

The default floating toolbar hugs its contents; `variant="docked"` fills its
container. `orientation="vertical"` stacks actions for a floating side toolbar.
Both variants support `color="standard"` and `color="vibrant"`. A docked toolbar
spaces actions evenly at compact widths and centres them at larger widths;
`alignment` can instead select `start`, `center`, or `space-between`.

The floating surface is 64px high or, vertically, 64px wide, with 8px outer
padding and 4px gaps. Docked surfaces are at least 64px high with 16px side
padding. Floating surfaces use elevation level 3 and full corners; docked
surfaces are flat and square. Controls may grow the surface. The existing
squircle corner convention applies.

Use standard icon buttons for ordinary actions, filled buttons for a single
emphasised action, and tonal icon buttons with `selected` for toggles. Toolbar
colours adapt standard and selected tonal icons to the chosen surface. To make
the selected tonal icon round as in the specification, use `shape="square"`.
State and actions remain owned by the caller.

Pass a `Fab` via `fab` to place it 8px after the floating surface; use
`secondary-container` for standard and `tertiary-container` for vibrant.
Baseline FABs use level 1 elevation and medium FABs level 2. Choose a FAB or
another emphasised action, rather than both. The toolbar does not position
itself: the caller must reserve space, place docked toolbars at the bottom, and
leave floating toolbars at least 16px from the window edge (24px for vertical).
Do not place a docked toolbar alongside bottom navigation.

Use a menu for less frequent actions when space is limited. As a fallback,
the surface scrolls rather than clipping controls; callers must make the
overflow discoverable and keep the FAB and toolbar within the available area.
There is no automatic overflow menu, scroll-triggered collapse or page
positioning.

The container exposes `role="toolbar"` and its orientation. Tab visits each
control, as in the MD3 accessibility guidance. Arrow keys move between enabled
actions, following the orientation and RTL, and Home/End reach either end.
Text inputs and nested menus retain their own keys; `aria-disabled` actions
remain discoverable. This deliberately differs from the single-tab-stop
composite pattern in Modern Web Guidance to preserve MD3's specified Tab
behaviour. Native controls retain their normal activation and focus indicators.

See **Components / Toolbar** in Storybook. References: [MD3 specs](https://m3.material.io/components/toolbars/specs),
[guidelines](https://m3.material.io/components/toolbars/guidelines), and
[accessibility](https://m3.material.io/components/toolbars/accessibility).
