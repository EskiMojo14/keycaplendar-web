# Sliders

The shared slider components follow the [Material 3 slider specifications](https://m3.material.io/components/sliders/specs) and the [M3 Expressive Web slider reference](https://m3e.kyralabs.dev/components/slider/). They use React Aria for thumb interaction and accessibility, while the project owns the visual design and public API.

## Components

- `Slider` selects one value. It supports `standard` and `centered` variants, horizontal and vertical orientation, five sizes (`xs` through `xl`), discrete stops, an optional inset icon, and a value indicator while focused or dragging.
- `RangeSlider` selects two values with independently named thumbs that meet but never cross. Range sliders are horizontal, matching the Material guidance.

Both components accept `minValue`, `maxValue`, `step`, `value` or `defaultValue`, `isDisabled`, `formatOptions`, `onValueChange`, and `onValueChangeFinished`. Without a positive `step`, the slider is continuous and keyboard input moves by one per cent of its range. A positive step adds stop indicators and snaps values to those stops.

When uncontrolled and given neither `value` nor `defaultValue`, `Slider` starts at `minValue` and `RangeSlider` spans from `minValue` to `maxValue`.

Explicitly discrete sliders give preference-gated selection haptics on changed
values, with rapid ticks limited to one every 50ms. Continuous sliders stay
quiet, and neither variant plays sounds. Programmatic updates, unchanged
endpoints, disabled controls and native resets give no feedback.
See [Haptics](haptics.md).

Both accept `name` and `form` for native submission, including external forms.
A range submits two ordered entries with the same name; read them with
`FormData.getAll(name)`. Native reset restores the complete default range
without firing change callbacks. Controlled values stay authoritative and
cancelled resets preserve edits. Disabled ancestor fieldsets prevent track
interaction and omit the native inputs. See [Native forms](native-forms.md).

Provide a visible `label`, `aria-label`, or `aria-labelledby`. Range thumbs default to “Range start” and “Range end”; pass `thumbLabels` to provide names that suit the values, such as “Minimum price” and “Maximum price”. The `icon` slot is decorative and is shown for standard M, L, and XL sliders. When the active track cannot fit the icon, it moves to the inactive track. An optional `minValueIcon` replaces it at the minimum value, for example to show a mute icon at zero.

## Appearance and interaction states

Track heights for XS–XL are 16, 24, 40, 56, and 96px; handle lengths are
44, 44, 52, 68, and 108px, following the Material specification measurements.
Outer track corners use 8, 8, 12, 16, and 28px radii with the project's
global squircle treatment. Corners facing a handle use a 2px radius.

The handle is 4px wide at rest and on hover, and immediately halves to 2px
when focused or pressed. The 48px minimum interaction target does not shrink.
Keyboard focus adds an outline and value indicator; pressing also shows the
value indicator. There is no circular state layer or hover expansion.

Track segments stop 8px from each handle's centre (6px clear of the resting
handle). Both ends of the handle's travel are inset 6px from the track's
outer edges. Stop markers share that travel and are clipped out of the
handle gaps; at maximum, the end marker sits on the handle. Discrete
sliders show both end stops and interior steps. Disabled active and inactive
tracks use on-surface at 38% and 12% opacity respectively.

## Usage

```tsx
import { MdSymbol } from "#/shared/components/symbol";

<Slider
  aria-label="Brightness"
  defaultValue={60}
  minValue={0}
  maxValue={100}
  step={10}
/>

<Slider
  aria-label="Volume"
  defaultValue={0}
  minValue={0}
  maxValue={1}
  size="m"
  icon={<MdSymbol>volume_up</MdSymbol>}
  minValueIcon={<MdSymbol>volume_off</MdSymbol>}
/>

<RangeSlider
  aria-label="Price"
  thumbLabels={["Minimum price", "Maximum price"]}
  defaultValue={[100, 350]}
  minValue={0}
  maxValue={500}
  step={10}
  formatOptions={{ style: "currency", currency: "GBP", maximumFractionDigits: 0 }}
/>
```

For vertical sliders, set `orientation="vertical"` and a block size through `style`. The minimum value is at the bottom. Range sliders intentionally do not expose vertical orientation.
