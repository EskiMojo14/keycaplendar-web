# Sounds

Shared components play short sound effects from Google's
[Material sound resources](https://m2.material.io/design/sound/sound-resources.html),
licensed under CC BY 4.0 (see `THIRD_PARTY_NOTICES`). The files live in
[`src/shared/assets/sounds/`](../src/shared/assets/sounds/) and are imported
with `?url`, so only the sounds in use are emitted with hashed names.

## Playing sounds

Call the function returned by `useSoundEffect` from
[`src/shared/lib/feedback/sounds.ts`](../src/shared/lib/feedback/sounds.ts) with a semantic
effect name. It does nothing while the user's sound preference is off,
which is the default.

```tsx
const playSoundEffect = useSoundEffect();

function handleChange(checked: boolean) {
  playSoundEffect(checked ? "toggleOn" : "toggleOff");
}
```

`playSound` ignores the preference. Use it only when the preference itself is
being turned on, where the hook's value is still off.

All sounds share one lazily created `AudioContext`. Each file is fetched and
decoded on first use and cached afterwards; failed loads are retried on the
next play. Playback errors are ignored because sounds are optional feedback.
Browsers without Ogg Vorbis decoding, including Safari before 18.4, stay silent.

Play from the user's event handler, as with [haptics](haptics.md). For a
confirmed async toggle, call `usePrepareSoundEffect` from the initiating user
gesture, set `selectionSound={false}` on the toggle button, and play the
appropriate effect only after the change succeeds. Preparation is silent and
respects the sound preference. A context created outside a user gesture starts
suspended; it is resumed on each play.

## Where sounds apply

Sounds follow the discrete selection and navigation interactions below, plus
snackbar notifications. Slider steps and date/time confirmations provide
[haptics only](haptics.md#where-haptics-apply).

| Interaction                                                                                    | Effect                                                                                  |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Selecting a `Button`, `IconButton`, `FilterChip` or `Switch`                                   | `toggleOn`                                                                              |
| Deselecting a `Button`, `IconButton`, `FilterChip` or `Switch`                                 | `toggleOff`                                                                             |
| Checking a `Checkbox` or choosing a different `RadioButton`                                    | `toggleOn`                                                                              |
| Unchecking a `Checkbox`                                                                        | `toggleOff`                                                                             |
| Adding an autocomplete option                                                                  | `toggleOn`                                                                              |
| Removing a multiple-autocomplete option                                                        | `toggleOff`                                                                             |
| Changing the selected local `Tab`                                                              | `navigate`                                                                              |
| Following a navigation rail/bar item, link tab, or filter-chip link to a different destination | `navigate`                                                                              |
| Removing a chip                                                                                | `remove`                                                                                |
| Showing a snackbar message                                                                     | `notify`, or `error` with `sound: "error"`, once per message; `sound: "none"` is silent |

Confirmed toggles stay silent when opening or cancelling confirmation, and
play the selection sound only after a successful change. Failed changes use
their normal error feedback instead. Other ordinary action buttons, links, menu items, sliders, and date/time
confirmations stay silent. Unchanged selections, programmatic updates,
disabled controls and native form resets do not play sounds.

## Storybook and tests

Storybook's Sound toolbar control injects `SoundContext`; it defaults to on,
unlike the application. Browser tests must turn sound on through the context,
even when asserting that an interaction is silent, and can observe playback at the Web Audio boundary:

```ts
using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
```

Playback is asynchronous, so poll for the call with `expect.poll`.
