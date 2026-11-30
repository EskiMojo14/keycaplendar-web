# Color pickers

`ColorPicker` edits a color in Material's HCT space: an outlined hex field plus
hue, chroma and tone fields, each paired with a slider whose track previews the
color along that channel.

```tsx
import { ColorPicker } from "#/shared/components/color-picker";

<ColorPicker label="Seed color" name="seed" value={seed} onValueChange={setSeed} />;
```

## API

- `value` accepts `#rgb` or `#rrggbb`; `onValueChange` receives lowercase
  `#rrggbb`. The picker is controlled. If the parent doesn't apply a change, the
  picker returns to `value`.
- `label` names the native `fieldset`. By default it is a visible `legend`;
  use `hideLabel` when a surrounding title already provides the visual label.
  `hexTrailingIcon` accepts an icon or a labelled icon button in the hex field.
  `disabled` and other
  fieldset props apply to the whole group. `name` submits the hex field with a form.

## Behavior

- Activate the hex swatch to open the browser's native color picker. Choosing
  a color updates the hex field and HCT channels, just like typing a valid hex.
- The picker keeps the requested hue, chroma and tone while `value` matches the
  color it last emitted. Hue therefore survives zero chroma, and chroma above
  the sRGB gamut stays where the user put it, while the emitted hex uses the
  solver's clamped color. A different outside `value` replaces those channels.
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
beveled corners, a state layer
(hover 8%, focus 10%, pressed 10%) and an unbounded `useRipple` wave. Keyboard
focus adds a 3px secondary outline to the thumb. Each slider keeps a 48px
interaction area. Forced colors replace the halo with a system-colored thumb
and outlined track.
