# Toolbars

`Toolbar` groups page actions in an MD3 Expressive docked or floating surface.
Give it an accessible name and compose existing buttons, inputs and other
controls. Icon-only controls need their own accessible names.

```tsx
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { Toolbar } from "#/shared/components/toolbar";

<Toolbar aria-label="Editing actions" variant="floating" color="vibrant">
  <IconButton tooltip="Draw" color="standard" icon={<MdSymbol>brush</MdSymbol>} />
  <IconButton tooltip="Add image" color="standard" icon={<MdSymbol>image</MdSymbol>} />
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
emphasised action, and tonal icon buttons with `selected` for toggles. For a button that shows a
state but isn't a toggle, such as one that opens a dialog, use `appearsSelected`
on a tonal icon button and describe the state with `aria-description`. Toolbar
colours adapt standard and selected tonal icons to the chosen surface.
Disabled buttons use the vibrant surface's on-primary-container colour when
the toolbar is vibrant. Its filled icon buttons invert the toolbar's colours, and
focus outlines match its icons, because the primary colour can be almost the same
as the container.
Floating toolbar buttons keep full radii in selected, unselected and pressed
states, regardless of their regular round or square shape. Explicit custom
polygon shapes are preserved. Docked toolbar buttons retain their own shape
behaviour. State and actions remain owned by the caller.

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

Keyset details use a vibrant floating toolbar for sharing and seed-colour actions,
with saved-set toggles for signed-in users. Share/Copy link is a standard action
without a persistent background, not a tonal selection toggle.
It is horizontal and centred 16px above the safe-area bottom on phones and
small tablets, replacing bottom navigation; from 905px it becomes vertical,
centred at the viewport's end edge with 24px clearance. The detail route
preloads saved-set status alongside the keyset, so the complete toolbar enters
without resizing. Subsequent loading occupies the mobile toolbar's place.
Initial and background saved-set failures use persistent, dismissible snackbars
with a Retry action, rather than inline errors. Sharing and seed-colour actions
stay available, and cached saved-set controls remain visible after a failed
refetch. The shell reserves space for the toolbar and snackbars.
See [Responsive navigation](navigation.md).
Saved-set toggles remain interactive while changes save. Their latest selection
is shown immediately; changes to each button are debounced for 400ms, and
intermediate changes are coalesced while saves are in flight. Pending changes
are submitted when leaving the detail route. Saves are ordered with changes
started from Search. Closing or reloading the browser during the debounce can
interrupt an unsent change. A failed save restores the last
confirmed state unless a newer change is still pending, and reports the failure
in a snackbar.
The Seed colour action saves the keyset's stored seed as the user's global
preference. Its SoftBurst shape matches the preset-colour control in
Preferences; it is an action, not a selection toggle. It remains available
while saved-set status loads or fails. When
the keyset has no seed, the action is unavailable with an accessible explanation.
Editors also have a Delete action, last in the toolbar, and an Edit FAB. On
phones and small tablets, where those don't all fit, a More actions menu at the end of their
toolbar holds Share and Delete instead.
See [Deleting keysets](data-authorization.md#deleting-keysets).
On route transitions the toolbar slides in from and out towards the nearest
viewport edge: the bottom on smaller screens and the end edge on larger screens.
The mobile navigation bar also extends its background below the viewport during motion.
Reduced motion removes these animations. Browsers without view transitions
still animate toolbar entry but remove it immediately on exit.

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
