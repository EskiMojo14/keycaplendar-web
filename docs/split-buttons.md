# Split buttons

`SplitButton` pairs a primary command with a menu of related actions. It composes
`Button`, `IconButton` and `Menu`; the primary action never also opens the menu.

```tsx
import { SplitButton } from "#/shared/components/buttons/split-button";
import { MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";

<SplitButton
  icon={<MdSymbol>send</MdSymbol>}
  onClick={send}
  menuLabel="More send options"
  menu={
    <>
      <MenuItem onClick={schedule}>Schedule send</MenuItem>
      <MenuItem onClick={saveDraft}>Save draft</MenuItem>
    </>
  }
>
  Send
</SplitButton>;
```

## API and interaction

- `children` is the leading label; keep it brief. `menu` contains the existing
  command/link menu items. `menuLabel` is required and names the dropdown button.
- `color` supports filled (default), tonal, elevated and outlined. `size` uses the
  five existing button size names; small is the default.
- `menuAlign` is logical start/end alignment on the trailing button (default end).
  The menu retains its 4px offset, native dismissal, viewport flipping and fallbacks.
- Native button props, refs and tooltip props belong to the leading action.
  `className`, `style` and `dir` apply to the whole split-button layout.
- Tab reaches each button independently. The trailing button uses the menu's
  Enter/Space/Arrow Up/Down opening and Escape focus restoration. It never submits
  a form; a leading `type="submit"` button can.
- `disabled` and `aria-disabled` block both actions. Becoming disabled dismisses
  an already-open menu.

A native fieldset groups the two controls without making them selectable options
or borrowing connected `ButtonGroup` width redistribution and keyboard behavior.

## MD3 measurements

The table follows Google's generated AndroidX Material 3 split-button tokens.
Density adjusts height through the shared density offset; widths remain at least
48px so small controls' expanded hit targets never overlap.

| Size        | Height | Leading padding start/end | Trailing padding each side | Trailing icon | Inner corner rest / interactive |
| ----------- | ------ | ------------------------- | -------------------------- | ------------- | ------------------------------- |
| Extra small | 32px   | 12px / 10px               | 13px                       | 22px          | 4px / 8px                       |
| Small       | 40px   | 16px / 12px               | 13px                       | 22px          | 4px / 12px                      |
| Medium      | 56px   | 24px / 24px               | 15px                       | 26px          | 4px / 12px                      |
| Large       | 96px   | 48px / 48px               | 29px                       | 38px          | 8px / 20px                      |
| Extra large | 136px  | 64px / 64px               | 43px                       | 50px          | 12px / 20px                     |

The gap is 2px. Outer corners are full; the open menu button's inner corners
become full too. Pressed corners take priority over the open shape. The trailing
icon uses the reference's 0.11 optical-centering coefficient, with logical padding
so it follows RTL. The fixed expand/collapse icon rotates inward 180 degrees
using the standard motion scheme, even under an expressive ancestor.

Colors follow the shared button system: primary/on-primary, secondary-container/
on-secondary-container, surface-container-low/primary with level-1 elevation, or
outline-variant/on-surface-variant. Hovering either segment raises it by one
level, except when outlined. Disabled containers use on-surface at 10%, with
content at 38%. Disabled outlines keep their enabled color, as in Material Web,
because Compose's 10% is too faint to see. The open dropdown retains its color and
adds the shared pressed-state layer rather than adopting toggle-button colors.

Reduced motion removes the introduced transitions except the shadow's; forced colors retain separate
control borders and a highlighted open state. Labels can wrap in narrow layouts,
with both segments keeping the same height. Existing project fonts and squircle
corner rendering are retained as deliberate design-system adaptations.

## References

- [MD3 specs](https://m3.material.io/components/split-button/specs),
  [guidelines](https://m3.material.io/components/split-button/guidelines) and
  [accessibility](https://m3.material.io/components/split-button/accessibility)
- [Google's split-button implementation and token references](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/SplitButton.kt)
- [Kyra Labs web implementation reference](https://m3e.kyralabs.dev/components/split-button/)
- [Menus](menus.md), [density](density.md) and [stylesheet loading](stylesheet-loading.md)
