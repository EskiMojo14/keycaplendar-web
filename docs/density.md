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
  <!-- Buttons and icon buttons use the denser container height. -->
</section>
```

The density stylesheet resolves `--md-density-px` at each density boundary,
so nested presets override the surrounding density. Component styles add this
offset to their size-specific heights. Horizontal padding, widths, gaps,
typography, and icons are unchanged. The `large` preset preserves the project's
existing roomier option.

## Hit targets

Buttons and icon buttons retain at least 48x48px interactive targets at every
preset. A centered, absolutely positioned `::after` pseudo-element expands
the target without changing the visible container or reserving layout space.
Ripples remain bounded to the visible container.

Callers must leave enough room for expanded targets so neighboring controls
do not overlap. Avoid clipping ancestors that would cut off these targets.

## Storybook

Use the **Density** toolbar to change the preview's root preset. Local
`data-density` boundaries still take precedence. **Foundations / Density**
compares all three presets side by side, including buttons and icon buttons.
