# Component density

Density follows [Material 3 component scaling](https://m3.material.io/foundations/layout/grids-spacing/density):
each scale step changes container height by 4px without changing text or icon size.
Density is an explicit preference, not a responsive breakpoint.

Set `data-density` on the root or a container to apply an existing preset:

| Preset   | Scale | Height offset |
| -------- | ----- | ------------- |
| `small`  | -2    | -8px          |
| `medium` | 0     | 0px (default) |
| `large`  | +2    | +8px          |

```html
<section data-density="small">
  <!-- Buttons, icon buttons and chips use the denser container height. -->
</section>
```

The density stylesheet resolves `--md-density-px` at each density boundary,
so nested presets override the surrounding density. Component styles add this
offset to their size-specific heights. Lists and file inputs also adjust vertical
padding so their content can fit the denser container. Horizontal padding, widths, gaps,
typography, and icons are unchanged. The `large` preset preserves the project's
existing roomier option.

## Where density applies

MD3 advises against increasing density for focused tasks and for components
that alert people to changes. Components inherit the surrounding preset, but
these surfaces reset to `medium` with a nested `data-density` boundary:

- Date and time picker surfaces: modal, docked, range, and time pickers. The
  fields that open them still follow density.
- [Color picker preset palette](color-pickers.md#behavior). The trigger and
  fields still follow density.
- Alert dialogs. `Dialog` sets `medium` by default for `variant="alert"`;
  standard dialogs inherit density unless they pass `density`.
- Snackbars.

Menu and autocomplete rows already keep a 48px minimum, so `small` does not
make them denser. Forms, lists, tabs, chips, and standard dialogs such as
preferences follow the selected preset.

## Hit targets

Buttons, icon buttons, chips, and list row actions retain at least 48x48px
interactive targets at every preset. For buttons and chips, an absolutely
positioned `::after` pseudo-element expands
the target without changing the visible container or reserving layout space.
Ripples remain bounded to the visible container.

Button and icon-button targets are centered. Chip targets are start-aligned;
the separate close target grows outward
instead of covering the primary action. See [Chips](chips.md) for spacing
and the 24px minimum visible chip height.

Callers must leave enough room for expanded targets so neighboring controls
do not overlap. Avoid clipping ancestors that would cut off these targets.

## Storybook

Use the **Density** toolbar to change the preview's root preset. Local
`data-density` boundaries still take precedence. **Foundations / Density**
compares all three presets side by side, including buttons and icon buttons.
