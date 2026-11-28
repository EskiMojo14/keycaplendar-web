# Menus

`Menu` reveals command actions on a temporary MD3 surface, anchored to a
`Button`, `IconButton`, or another component that forwards native button
attributes and its ref.

```tsx
import { Button } from "#/shared/components/button";
import { IconButton } from "#/shared/components/icon-button";
import {
  ExternalLinkMenuItem,
  InternalLinkMenuItem,
  Menu,
  MenuDivider,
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
  trigger={(props) => (
    <IconButton
      {...props}
      aria-label="More options"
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

`align` selects logical start/end alignment below the trigger. Native CSS anchor
positioning flips the menu at viewport edges; a measured, fixed-position fallback
keeps it tethered when anchor positioning is unavailable, including on scrolling
and resizing. `dir` and the trigger's inherited direction should agree.

## Interaction

- Click toggles the menu, leaving focus on the trigger. Enter or Space opens and
  focuses the first enabled action. Arrow Down/Up opens at the first/last action.
- Arrow keys navigate enabled actions, Home/End reach the ends, and typing finds
  actions by label. Disabled actions and dividers are skipped.
- Escape closes and restores trigger focus. Tab closes and continues outside the
  menu; focus moving outside also closes it.
- Selecting a command closes the menu and restores focus unless the action
  deliberately moved focus elsewhere. `event.preventDefault()` in an item's
  `onClick` keeps the menu open.
- Native `popover="auto"` handles outside-click dismissal and closes other
  independent menus. React's expanded state follows browser toggle events.
  Closed surfaces become inert immediately, so exit animations don't leave
  invisible actions in the keyboard or accessibility navigation order.

Menus use native `focusgroup` where available, with arrow-key
navigation installed only in unsupported browsers. Explicit ARIA menu/item roles
are retained because the verified Chromium 150 runtime supports focusgroup movement
but doesn't expose its inferred menu roles in the accessibility tree. Explicit roles
preserve native movement while making the widget accessible. Invoker commands fall back
to `popovertarget`; [browser initialization](browser-polyfills.md) loads the
Popover polyfill only when needed, before components mount.
Missing source anchoring receives a per-instance named anchor.
Menus and [select menus](select-menus.md) share geometry helpers for consistent
RTL alignment, viewport clamping and legacy-browser positioning.

Use `MenuItem` for commands, `ExternalLinkMenuItem` for native anchors,
`InternalLinkMenuItem` for typed TanStack Router navigation, and `MenuDivider` for
native separators. All item kinds share styling, focus navigation and dismissal.
Links preserve native destination URLs, refs, modified clicks, `target` and `rel`.
Disabled links have no `href`, can't activate, and are skipped by arrow navigation.
Internal links close before the router prevents native navigation, but only after
the caller's click handler has had a chance to cancel the action.

Items accept
native button props, an optional decorative `icon`, and `trailingText` for a
visual shortcut hint; it doesn't install that shortcut. This API doesn't implement
nested menus or checkable selections. Link items accept native anchor props
instead of button props; internal links also accept the router's typed route props.

## Styling and references

Shared CSS loads through the application stylesheet, not a side-effect JavaScript
import. Measurements and colors follow Google's Material Web menu and menu-item
token mappings:

| Part               | Measurement or system token                                       |
| ------------------ | ----------------------------------------------------------------- |
| Surface            | `surface-container`, level-2 elevation, extra-small (4px) corners |
| Surface spacing    | 8px above/below; 112-280px width, constrained to the viewport     |
| One-line row       | 56px default height, 12px vertical and 16px horizontal padding    |
| Leading slot       | 24px icon, 16px content gap                                       |
| Label              | Body-large (16px/24px), `on-surface`                              |
| Icon and shortcut  | `on-surface-variant`; shortcut uses label-small                   |
| Disabled item      | 30% whole-item opacity, matching Material Web's menu-item token   |
| Divider            | 1px `outline-variant`, 8px vertical spacing                       |
| Interaction layers | Shared hover/focus/pressed state-opacity tokens over `on-surface` |

Compact density reduces the row to 48px; large density increases it to 64px.
Keyboard focus is visibly outlined, forced colors retain
borders and disabled states, and reduced motion removes the opacity transition.

This is a single-surface MD3 command menu, not the segmented Expressive selection
menu shown in some upstream examples.
Project fonts and beveled corners are retained rather than replacing them with
Material's default font and rounded geometry.

- [Official MD3 menus](https://m3.material.io/components/menus/overview)
- [Google menu tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-menu.scss)
- [Google menu-item tokens](https://github.com/material-components/material-web/blob/main/tokens/_md-comp-menu-item.scss)
- [Google item measurements and type/color mappings](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-list.scss)
- [Kyra Labs menu reference](https://m3e.kyralabs.dev/components/menu/)
- [Stylesheet loading](stylesheet-loading.md)
