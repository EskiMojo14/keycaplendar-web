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

| Interaction                                                         | Preset      |
| ------------------------------------------------------------------- | ----------- |
| Toggling a `Button` or `IconButton` with `selected`                 | `selection` |
| Toggling a `FilterChip`                                             | `selection` |
| Toggling a `Switch`                                                 | `selection` |
| Changing the selected local `Tab` by pointer or keyboard            | `selection` |
| Following a navigation rail/bar item to a different destination     | `selection` |
| Following a link tab or filter-chip link to a different destination | `selection` |
| Choosing an autocomplete option that changes the value              | `selection` |
| Removing a chip                                                     | `light`     |

The same interactions play [sounds](sounds.md). Other ordinary action buttons,
links, menu items, and continuous controls such as sliders stay silent. Link
haptics skip the current page, modified clicks, and links that open in another
browsing context.

## Testing

Spy on the library boundary instead of mocking the module, so in-module calls
are observed:

```ts
using trigger = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
```
