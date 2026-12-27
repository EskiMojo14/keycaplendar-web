# Tooltips

`Button` and its [link variants](link-buttons.md) accept optional tooltips.
`IconButton`, FABs, and their link variants require a non-empty plain `tooltip`
that supplies their accessible name by default. All accept `tooltipOpts` and
`popoverRef` without adding a layout wrapper.

```tsx
<IconButton icon={<MdSymbol>favorite</MdSymbol>} tooltip="Favourite" />;

<IconButton
  icon={<MdSymbol>edit</MdSymbol>}
  tooltip="Edit"
  tooltipAsLabel={false}
  aria-label="Edit Example Blue"
/>;

<Button
  tooltip={{
    subhead: "Local storage",
    supporting: "Preferences are remembered only in this browser.",
    actions: <Button color="text">Learn more</Button>,
  }}
>
  Storage
</Button>;
```

For text buttons, explicit native `title` props still work when `tooltip` is
omitted. A supplied tooltip suppresses the native title to avoid competing
hints; `tooltip=""` disables both. Icon buttons reject empty tooltips.

## Content and accessibility

Follow [MD3 tooltip guidance](https://m3.material.io/components/tooltips/guidelines):

- Use short plain hints for supplemental labels or messages. Do not repeat
  visible text-button labels or hide essential instructions in a tooltip.
- Use rich hints for extra context, with an optional subhead and up to two
  relevant actions. Interactive hints use a non-modal dialog role.
- Keep accessible names stable. Plain descriptions explicitly associate
  supplemental text without replacing author-supplied descriptions or
  repeating an identical accessible name.
- Keep icon-button and FAB tooltip labels concise and meaningful. Where nearby
  content identifies an item, set `tooltipAsLabel={false}` and provide a specific
  `aria-label` or `aria-labelledby`, beginning with the visible tooltip text.
  The short tooltip is not repeated as an accessible description when it is
  already the beginning of the name. `tooltipAsLabel` also remains available
  for other tooltip triggers with non-empty plain hints. Rich hints cannot use it.
- Native disabled buttons cannot invoke hints. Use `aria-disabled` when a
  focusable, non-activating control needs to explain why it is unavailable.

`withTooltip(Component, defaults?)` supports other button or link components.
They must forward their ref and HTML attributes to the interactive element.
React 19 refs reach the underlying native control; `popoverRef` reaches the hint.

## Behavior and appearance

`tooltipOpts` supports `placement: "top" | "bottom" | "left" | "right" | "start" | "end"` and a
hover `delay` in milliseconds (default 500). Once a tooltip is open, hovering
another trigger opens its tooltip immediately, regardless of its configured
delay. The configured delay resumes when no tooltip is open. Keyboard focus opens immediately.
Plain hints default above the trigger with a 4px gap; rich hints default below
with an 8px gap. Choose bottom placement for controls in an app bar.
`start` and `end` follow the trigger's text direction: left/right in LTR and
right/left in RTL. `left` and `right` always refer to physical sides.
Logical placements try the opposite side when space is limited, then above or
below if neither inline side fits, keeping the trigger unobscured.

Hints remain hoverable and close 1.5 seconds after leaving the trigger and
hint. Escape and outside presses dismiss them, and opening another hint closes
the previous one without dismissing an enclosing popover. For a trigger directly
inside a modal dialog or side sheet, one Escape press closes the modal as well.
The tooltip handles this, so don't add Escape listeners to modals to work around an
open hint. When testing Escape in a modal, wait for its close button's tooltip first:
focus shows it at a slightly different time on each run.
Switching hints skips the previous hint's exit animation so two hints are never
displayed together.
Touch long-press reveals the hint without also activating the control on release;
ordinary taps retain their normal action.

Plain hints use inverse-surface colors, body-small typography, a 24px minimum
height, and 4px/8px padding. Rich hints use surface-container colors, body-medium
text, title-small subheads, 12px/16px/8px top/side/bottom padding, and
[level 2 elevation](elevation.md). Every
font token includes its matching letter-spacing token. The project's squircle
styling is preserved. Entry uses the fast spatial and effects springs; exit
only fades. Reduced motion disables tooltip transitions.

Styles load through the head-linked global stylesheet, not component JavaScript.
Hint popovers use the top layer; CSS anchors provide placement and viewport
flipping. Browsers without anchor positioning retain centered popover placement
instead of stranding the hint at the viewport origin.

The `interestfor` polyfill is loaded only without native interest invokers.
The Popover polyfill is loaded only without native Popover support.
[Browser initialization](browser-polyfills.md) loads them before components
mount, rather than each tooltip owning a loader. Older
Popover implementations also get explicit single-hint and outside-dismiss
handling. Polyfilled popovers cannot escape all clipping ancestors like the
native top layer can.

## Upstream provenance

Adapted from [EskiMojo14/eskimojo's tooltip](https://github.com/EskiMojo14/eskimojo/tree/20f7ad2d1bebd7495eb4025840b34aaf70a2272d/src/shared/components/tooltip),
revision `20f7ad2d1bebd7495eb4025840b34aaf70a2272d`. The component's
[MIT notice](../src/shared/components/tooltip/LICENSE) is retained.

Local changes adapt tokens and BEM modifiers, pair font and letter spacing,
correct MD3 padding/placement/dismissal delay, add explicit accessibility
relations and compatibility handling, and omit upstream chart-specific styles.
When refreshing, compare against this pinned revision and retain these
integration requirements rather than replacing local files wholesale.
