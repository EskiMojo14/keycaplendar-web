# Haptics

Shared components give haptic feedback through
[`web-haptics`](https://haptics.lochie.me). Devices with the Vibration API
vibrate directly; elsewhere (notably iOS Safari) the library clicks a hidden
native switch, which produces the system haptic.

## Shared instance

Call the function returned by `useHapticFeedback` from
[`src/shared/lib/feedback/haptics.ts`](../src/shared/lib/feedback/haptics.ts).
It does nothing while the user's haptics preference is off. `triggerHaptic`
ignores the preference and is reserved for confirming that haptics were turned
back on. For links, check
`isLinkNavigationClick` from [`src/shared/lib/links.ts`](../src/shared/lib/links.ts)
first. Do not use the
library's `useWebHaptics` hook or create another `WebHaptics`: every instance
appends its own hidden switch to `document.body`.

Trigger from the user's event handler. The iOS fallback only works while the
browser still treats the call as part of a user gesture, so do not trigger
after awaiting asynchronous work.

The General preferences tab has a separate Haptic feedback switch, on by
default. Turning it off does not vibrate; turning it on confirms the change.
Storybook's Haptics toolbar control injects `HapticsContext` and defaults to on.

## Where haptics apply

Haptics confirm a change of state the user made, not every press.

| Interaction                                                                | Preset      |
| -------------------------------------------------------------------------- | ----------- |
| Toggling a `Button` or `IconButton` with `selected`                        | `selection` |
| Toggling a `FilterChip`                                                    | `selection` |
| Toggling a `Switch`                                                        | `selection` |
| Checking or unchecking a `Checkbox`, or choosing a different `RadioButton` | `selection` |
| Changing an explicitly discrete `Slider` or `RangeSlider` value            | `selection` |
| Committing a changed date, date range, or time in a picker                 | `light`     |
| Changing the selected local `Tab` by pointer or keyboard                   | `selection` |
| Following a navigation rail/bar item to a different destination            | `selection` |
| Following a link tab or filter-chip link to a different destination        | `selection` |
| Choosing an autocomplete option that changes the value                     | `selection` |
| Removing a chip                                                            | `light`     |

Selection controls play [sounds](sounds.md), but slider steps and date/time
confirmations are haptic-only. Discrete sliders require an explicit positive
`step`; rapid changes produce at most one tick every 50ms. Extra ticks are
dropped synchronously, never queued after the user gesture.

Picker feedback belongs to the commit boundary: choosing a docked calendar day,
pressing Enter to confirm a modal date, or saving a modal date, range, or time.
Browsing months, moving calendar focus, editing drafts, typing, cancelling,
and saving unchanged values do not trigger it. Autocomplete choices in the
imprecise date picker retain their existing selection feedback.

Programmatic updates, disabled controls and native form resets stay silent.
Other ordinary action buttons, links, menu items, and continuous controls,
including continuous and colour sliders, stay silent. Link
haptics skip the current page, modified clicks, and links that open in another
browsing context.

## Testing

Spy on the library boundary instead of mocking the module, so in-module calls
are observed:

```ts
using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
```
