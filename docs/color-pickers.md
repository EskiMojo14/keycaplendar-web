# Color pickers

`ColorField` provides the hex text field and native colour swatch without HCT
sliders or preset controls. It accepts a text value (including an empty value)
and reports text edits and native picker selections through `onValueChange`.
Valid three- or six-digit values accept an optional `#` and normalise to
lowercase `#rrggbb` on blur. The text field owns form submission and validation;
the swatch has no separate submitted value. An empty or invalid value leaves
the swatch unfilled.
Set `variant="filled"` to use the filled text-field appearance; the default is
`"outlined"`.

```tsx
import { ColorField } from "#/shared/components/color-picker";

<ColorField label="Hex colour" name="colour" value={hex} onValueChange={setHex} />;
```

`ColorPicker` edits a color in Material's HCT space: a hex field plus
hue, chroma and tone fields, each paired with a slider whose track previews the
color along that channel. Set `textFieldVariant="filled"` to fill all four
fields; they are outlined by default.

```tsx
import { ColorPicker } from "#/shared/components/color-picker";

<ColorPicker label="Seed colour" name="seed" value={seed} onValueChange={setSeed} />;
```

## API

- `value` accepts `#rgb` or `#rrggbb`; `onValueChange` receives lowercase
  `#rrggbb`. Both props are optional. Omit `value` for uncontrolled use with
  `defaultValue` (black when omitted). In controlled mode, if the parent doesn't
  apply a change, the picker returns to `value`.
- `label` names the native `fieldset`. By default it is a visible `legend`;
  use `hideLabel` when a surrounding title already provides the visual label.
  `disabled` and other
  fieldset props apply to the whole group. `name` submits one canonical lowercase
  `#rrggbb` value through the native colour input, independently of display text.
  `form` associates all validating/submitted inputs with an external form.
  `resetAction` places an optional reset control in a full-width row below the
  preset grid. `selectedPreset` can be `null` when the displayed color is only
  a fallback and no preset is selected; when omitted, it follows `value`.
  `onPresetSelect` reports every preset activation, including one that matches
  the current value.

## Behavior

- Native reset restores the default colour and channels without firing
  `onValueChange`, and clears drafts and validation feedback. Controlled values
  remain authoritative; cancelled resets preserve edits. See
  [Native forms](native-forms.md). Form consumers that compared the old uppercase
  display-field submission should now expect canonical lowercase hex.

- Activate the outlined squircle hex swatch to open the browser's native color picker. Choosing
  a color updates the hex field and HCT channels, just like typing a valid hex.
- Open the preset palette to choose from Material's standard 500 seed colors
  and the project's beige (`#d6c3a3`).
  Its tonal SoftBurst button is the hex field's trailing icon. Swatches appear in a shared
  anchored sheet with tooltips and ripple feedback. Unselected SoftBurst buttons
  use chroma-preserving extended color-container and on-color-container tokens; the selected
  button morphs to Clover4Leaf and uses the matching color and on-color tokens
  while exposing its pressed state. Each button shows a colorize icon.
  An optional reset action fills a row below the five-column preset grid.
  The palette stays open
  while trying different colors; Escape dismisses an open tooltip first, then
  the palette. The palette uses `medium` density to keep its swatches and reset
  action consistently sized; the trigger and fields still inherit density. Grid
  rows keep expanded 48px hit targets separate. Reactivating the selected
  preset still reports the activation but skips sound and haptic feedback.
  Icon grade follows the active foreground token in both selection states.
- The picker keeps the requested hue, chroma and tone while `value` matches the
  color it last emitted. Hue therefore survives zero chroma, and chroma above
  the sRGB gamut stays where the user put it, while the emitted hex uses the
  solver's clamped color. A different outside `value` replaces those channels
  and discards the previous field draft. The local slice keeps draft validation
  attached to that draft, so resetting or replacing it also clears its feedback.
- Text fields keep the user's in-progress text until blur. Valid hex colors and
  finite numbers apply immediately; numbers are clamped to the channel range.
  Invalid text reverts on blur.
- Ranges: hue 0-360, chroma 0-150 and tone 0-100. Fields display up to two
  decimal places.

## Sliders

Each slider is a native `input type="range"` with an accessible name; hue also
announces degrees. Sliders use integer steps and receive rounded values, so the
browser never sanitizes the value React tracks. A mismatch would make React
report a change from the native `change` event.

Track gradients sample each channel in HCT and include the selected hex color
as an exact stop under the thumb. The painted track lines up with the field
above it and flips in RTL. At either endpoint, the center of the thumb aligns
with the track edge, so half the thumb overhangs. The picker reserves space on
each side for the overhang and state layer without widening the track.

The transparent native range extends beyond both ends so the whole thumb
remains draggable. A decorative handle draws the white thumb with the project's
squircle corners, a state layer
(hover 8%, focus 10%, pressed 10%) and an unbounded `useRipple` wave. Keyboard
focus adds a 3px secondary outline to the thumb. Each slider keeps a 48px
interaction area. Forced colors replace the halo with a system-colored thumb
and outlined track.
