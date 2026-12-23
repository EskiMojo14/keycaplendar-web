# Menus

`Menu` reveals command actions on a temporary MD3 surface, anchored to a
`Button`, `IconButton`, or another component that forwards native button
attributes and its ref.

Shared menu-item styling gives selected items, such as autocomplete choices and
[selectable menu items](#selectable-items), a selected container, a checkmark
and emphasized body-large typography. Plain-text labels reserve both widths with
`WillEmphasize`, which also owns typography transitions and disables them for
reduced motion. See [Selection typography](selection-typography.md).

```tsx
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import {
  ExternalLinkMenuItem,
  InternalLinkMenuItem,
  Menu,
  MenuDivider,
  MenuGroup,
  MenuItem,
} from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";

<Menu trigger={(props) => <Button {...props}>Actions</Button>}>
  <MenuItem onClick={copy}>Copy</MenuItem>
  <InternalLinkMenuItem to="/{-$tab}">Calendar</InternalLinkMenuItem>
  <ExternalLinkMenuItem href="https://m3.material.io/components/menus/overview">
    Material Design menus
  </ExternalLinkMenuItem>
  <MenuItem disabled>Paste</MenuItem>
  <MenuDivider />
  <MenuItem onClick={remove}>Delete</MenuItem>
</Menu>

<Menu
  align="end"
  color="vibrant"
  trigger={(props) => (
    <IconButton
      {...props}
      tooltip="More options"
      icon={<MdSymbol>more_vert</MdSymbol>}
    />
  )}
>
  <MenuItem icon={<MdSymbol>edit</MdSymbol>} onClick={rename}>
    Rename
  </MenuItem>
</Menu>
```

Spread all trigger props onto the button. They provide unique IDs, its ref,
invocation, popup relationships, expanded state, and keyboard handlers. If you
add your own handlers, call the supplied handlers too unless the event was
prevented. Don't use a link as the trigger or replace the supplied ref.

## Shared sheet

`MenuSheet` is the lower-level anchored popover and surface used by `Menu` and
other controls that reveal button groups. It owns invocation, positioning,
outside-focus dismissal, Escape dismissal and focus restoration. Its `trigger`
render prop receives the same native button attributes as `Menu`; its content
render prop receives `close()`.

`MenuSheet` does not add menu roles or arrow-key navigation. Use `Menu` for a
command menu; use `MenuSheet` directly for a group of ordinary buttons, such as
the seed-color presets in [Color pickers](color-pickers.md). The sheet stays
open after clicks by default; each consumer owns its selection and dismissal
behavior, so command menus can close after activation while the color palette
can stay open for comparing choices.

```tsx
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MenuSheet } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";

<MenuSheet
  role="group"
  aria-label="Preset colours"
  trigger={(props) => (
    <IconButton {...props} tooltip="Preset colours" icon={<MdSymbol>palette</MdSymbol>} />
  )}
>
  <button type="button">Choose a colour</button>
</MenuSheet>;
```

`align` selects logical start/end alignment below the trigger. `Menu` and
`MenuSheet` default to `end`; pass `align="start"` for start alignment.
Native CSS anchor
positioning flips the menu at viewport edges; a measured, fixed-position fallback
keeps it tethered when anchor positioning is unavailable, including on scrolling
and resizing. The surface meets the trigger edge without a gap.
`dir` and the trigger's inherited direction should agree.

## Colors and grouping

Both `Menu` and [AutocompleteField](autocomplete-fields.md) accept
`color="standard"` (default) or `color="vibrant"`. Standard menus use
surface-container-low with on-surface text and on-surface-variant icons.
Vibrant menus use tertiary-container with on-tertiary-container content.
The color changes the popup, not its trigger or the autocomplete field's outline.

Use `MenuDivider` for a line within a continuous surface. For separate surfaces
with a 2px gap, put every action inside a `MenuGroup`. Groups share one menu's
keyboard sequence; they aren't separate menus.
Groups accept an optional visible `label`, or native `aria-label` /
`aria-labelledby` when no visible label is needed. Don't mix grouped and
unwrapped actions in the same menu.

```tsx
<Menu color="vibrant" trigger={(props) => <Button {...props}>Actions</Button>}>
  <MenuGroup aria-label="Clipboard">
    <MenuItem onClick={copy}>Copy</MenuItem>
    <MenuItem disabled>Paste</MenuItem>
  </MenuGroup>
  <MenuGroup label="Manage">
    <MenuItem onClick={rename}>Rename</MenuItem>
    <MenuDivider />
    <MenuItem onClick={remove}>Delete</MenuItem>
  </MenuGroup>
</Menu>
```

`AutocompleteField` can also present labelled option groups, separated by
dividers within a continuous surface. Its listbox retains its own selection and
keyboard semantics; see [Autocomplete fields](autocomplete-fields.md).

## Interaction

- Click, Enter, Space, and Up/Down open the menu and focus the first action.
- Up/Down wrap between actions, Home/End reach the ends, and typing finds actions
  by label. Disabled actions can receive focus but cannot be activated. Dividers
  and group labels never receive focus.
- Escape closes and restores trigger focus. Tab closes and continues outside the
  menu; focus moving outside also closes it.
- Selecting a command closes the menu and restores focus unless the action
  deliberately moved focus elsewhere. `event.preventDefault()` in an item's
  `onClick` keeps the menu open.
- Native `popover="auto"` handles outside-click dismissal and closes other
  independent menus. React's expanded state follows browser toggle events.
  Closed surfaces become inert immediately, so exit animations don't leave
  invisible actions in the keyboard or accessibility navigation order.

React Aria's `FocusScope` traverses the rendered menu items across groups.
Native buttons and links still activate the commands, and disabled items use
`aria-disabled` so they remain focusable. Invoker commands fall back to
`popovertarget`; [browser initialization](browser-polyfills.md) loads the
Popover polyfill only when needed, before components mount.
Missing source anchoring receives a per-instance named anchor.
Menus and [autocomplete fields](autocomplete-fields.md) share geometry helpers for consistent
RTL alignment, viewport clamping and legacy-browser positioning.

Use `MenuItem` for commands, `ExternalLinkMenuItem` for native anchors,
`InternalLinkMenuItem` for typed TanStack Router navigation, and `MenuDivider` for
native separators. All item kinds share styling, focus navigation and dismissal.
Links preserve native destination URLs, refs, modified clicks, `target` and `rel`.
Disabled links have no `href`, can't activate, and are skipped by arrow navigation.
Internal links close before the router prevents native navigation, but only after
the caller's click handler has had a chance to cancel the action.

Items accept native button props, an optional decorative leading `icon` or
`trailingIcon`, and `trailingText` for a visual shortcut hint; it doesn't install
that shortcut. Trailing icons and shortcut text are decorative and hidden from
assistive technology, so the item label must convey the action. Both can appear
together. This API doesn't implement
nested menus. Link items accept native anchor props
instead of button props; internal links also accept the router's typed route props.
Each `MenuGroup` independently reserves a leading icon slot only when one of
its items has an icon, aligning labels within that group. Ungrouped items share
one slot across the continuous menu, including across dividers.

## Selectable items

Pass `selected` to make a `MenuItem` a choice rather than a command. The menu
doesn't hold the selection: the consumer owns it and updates `selected` from the
item's `onClick`.

```tsx
<Menu trigger={(props) => <Button {...props}>{pageSize}</Button>}>
  {[10, 25, 50].map((size) => (
    <MenuItem key={size} selected={size === pageSize} onClick={() => setPageSize(size)}>
      {size}
    </MenuItem>
  ))}
</Menu>
```

Items are exclusive choices by default and render as `menuitemradio`. Pass
`selection="multiple"` for independent choices, rendered as `menuitemcheckbox`.
Both set `aria-checked`. Selected items look like selected
[autocomplete options](autocomplete-fields.md): the selected container colour,
emphasized label and a leading checkmark. An item with an `icon` swaps it for the
checkmark while selected. When no item in the menu or group has an icon, choices
reveal the checkmark slot only while selected, so unselected labels align with
any commands. Beside items with icons, every item keeps the slot.

## Styling and references

Shared CSS loads through the application stylesheet, not a side-effect JavaScript
import. Measurements and colors follow MD3 Expressive's vertical-menu
specification and AndroidX's segmented/standard/vibrant menu tokens:

| Part               | Measurement or system token                                                                    |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| Surface            | `surface-container-low` or `tertiary-container`, level-2 elevation, large (16px) outer corners |
| Surface spacing    | 2px above/below; 112-280px width, constrained to the viewport                                  |
| One-line row       | 48px default height, 12px padding, 4px horizontal inset                                        |
| Row shapes         | Medium (12px) outer corners on first/last rows, extra-small (4px) inner corners                |
| Leading slot       | 20px icon, 8px content gap                                                                     |
| Label              | Body-large (16px/24px), `on-surface`                                                           |
| Icon and shortcut  | 20px icons; `on-surface-variant` or `on-tertiary-container`; shortcut uses label-small         |
| Disabled content   | 38% content opacity                                                                            |
| Divider            | 1px `outline-variant`, 2px vertical / 12px horizontal spacing                                  |
| Groups             | 2px gap; large (16px) outer / small (8px) inner container corners                              |
| Group label        | 32px minimum height, body-large, 12px horizontal padding                                       |
| Interaction layers | Shared hover/focus/pressed opacities over `on-surface`                                         |

Rows preserve the project's 48px minimum target: compact/default density are
48px, and large density increases them to 56px. Larger text grows rows naturally.
Keyboard focus is visibly outlined, forced colors retain
borders and disabled states.
Keyboard navigation shows a focus outline, including on disabled commands.
Pointer opening and hovering can move focus without showing keyboard outlines.
Forced colors omit decorative state layers and ripples.
Command and link items use the shared bounded ripple for press feedback.
The ripple uses the menu's on-surface state color and replaces the ordinary
state layer while active, avoiding stacked overlays. Reduced motion uses a
static pressed fill instead of the expanding wave.
Menu items opt into `useRipple`'s `releaseOnBlur`: restoring trigger focus
releases the wave instead of canceling it, so press feedback survives the exit.

Item backgrounds, text, icons and state-layer opacity transition on the fast
effects spring. Corner changes use the fast spatial spring. Opening and closing
use a 150ms fast-effects fade with a subtle 4px slide; discrete `display` and
`overlay` transitions retain the top layer during exit, while content becomes
inert immediately. Reduced motion removes the slide and corner interpolation,
but retains a shorter 100ms fade and color feedback. The polyfill uses the fade without
the slide so transforms don't create a containing block for fallback positioning.
Browsers without discrete top-layer exit support dismiss immediately rather
than delaying native light-dismiss, invocation or focus restoration.

Gapped groups have their own backgrounds and level-2 shadows. A 4px transparent
outer gutter leaves room for those shadows inside the viewport-bounded scroll surface.
Vibrant focus rings use on-tertiary-container, rather than the common secondary
focus token, to retain contrast against tertiary-container across all palettes.
Vibrant state layers deliberately use on-surface instead of on-tertiary-container:
the latter's focus overlay drops normal text below 4.5:1 in the medium light palette.
Project fonts and squircle corners are retained rather than replacing them with
Material's default font and rounded geometry.

- [Official MD3 vertical-menu specifications](https://m3.material.io/components/menus/specs)
- [AndroidX segmented menu tokens](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/SegmentedMenuTokens.kt)
- [AndroidX standard menu colors](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/StandardMenuTokens.kt)
- [AndroidX vibrant menu colors](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/VibrantMenuTokens.kt)
- [Kyra Labs menu reference](https://m3e.kyralabs.dev/components/menu/)
- [Stylesheet loading](stylesheet-loading.md)
