# Switches

[`Switch`](../src/shared/components/switch/index.tsx) implements the MD3
switch (`md.comp.switch` tokens) on a native `<input type="checkbox">` with
`role="switch"`. The browser owns the checked state, keyboard toggling with
Space, form submission and reset, so the switch works controlled (`checked`)
or uncontrolled (`defaultChecked`).

```tsx
<Switch
  aria-labelledby={labelId}
  checked={sound}
  onCheckedChange={setSound}
  selectedIcon={<MdSymbol>volume_up</MdSymbol>}
  unselectedIcon={<MdSymbol>volume_off</MdSymbol>}
/>
```

## API

- Accepts native input props except `children`, `role` and `type`.
  `onChange` still receives the event; `onCheckedChange` receives the new
  boolean.
- Requires an accessible name through `aria-label` or `aria-labelledby`.
  A visible `<label htmlFor>` can also activate it; keep `aria-labelledby` so
  the type requirement is satisfied by the same visible text.
- `selectedIcon` and `unselectedIcon` are optional and independent. A handle
  shows an icon only in the state that has one. The unselected handle grows
  from 16px to 24px when it has an icon; the selected handle is always 24px. Icons are decorative; the switch's name and checked state
  carry the meaning.
- `hapticFeedback={false}` suppresses the switch's own haptic feedback, for
  controls such as the haptics preference that manage confirmation themselves.

## Interaction

- Native `name`, `value`, `required` and `form` props support validation,
  submission and external forms. An unchecked or disabled switch is omitted;
  disabled ancestor fieldsets also exclude it. Reset restores `defaultChecked`
  without firing change callbacks; cancelling reset preserves the selection.
  See [Native forms](native-forms.md).
- The wrapping `<label>` hosts an unbounded ripple, so pointer presses
  anywhere in the 48px hit target and Space on the focused input both
  register. Disabled switches show no ripple.
- Every change triggers the `selection` [haptic](haptics.md) and the
  `toggleOn` or `toggleOff` [sound](sounds.md), subject to their preferences.
- Pressing grows the handle to 28px. Handle travel and resizing use the shared
  spring tokens, which already honor reduced motion. In right-to-left
  documents the handle moves in the opposite direction.
- Keyboard focus draws a 2px primary outline around the track.

## Styling

- Colors follow the MD3 token mapping for selected, unselected, hover, focus,
  pressed and disabled states. The disabled track opacity sits on a
  pseudo-element so it does not fade the handle.
- One deliberate deviation: at medium and high contrast, including the
  system `prefers-contrast: more` default, a selected switch at rest uses
  `primary` for its icon. MD3's `on-primary-container` icon matches the
  `on-primary` handle in those schemes, which hides the icon. Standard contrast
  and the `primary-container` hover, focus and pressed handles keep the MD3
  roles. MD3 does not guarantee contrast
  between `on-primary-container` and the `on-primary` handle, and in medium
  and high contrast schemes the two are nearly the same, so the icon
  disappeared. Hover, focus and pressed handles use `primary-container`, so
  they keep `on-primary-container`.
- The 52×32px size is fixed. Switches do not scale with
  [density](density.md), matching MD3.
- The project-wide squircle treatment applies to the track, handle and state
  layer where supported.
