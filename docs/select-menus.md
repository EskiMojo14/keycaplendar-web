# Select menus

`SelectMenu` combines our outlined text field with an MD3 selection menu.
Selected labels stay visible in the field, comma-separated for multiple selection.
There is no search input or chip group. Typeahead means **letter-jump navigation**:
typing moves to a matching option without filtering or changing saved values.

```tsx
import { SelectMenu } from "#/shared/components/select-menu";
import type { SelectMenuOption } from "#/shared/components/select-menu";

const options = [
  { value: "cherry", label: "Cherry" },
  { value: "sa", label: "SA" },
  { value: "kat", label: "KAT", disabled: true },
] as const satisfies ReadonlyArray<SelectMenuOption>;

<SelectMenu
  label="Profile"
  name="profile"
  options={options}
  defaultValue="cherry"
  supportingText="Choose a profile."
/>;

<SelectMenu
  label="Profiles"
  name="profiles"
  options={options}
  multiple
  defaultValue={["cherry", "sa"]}
  required
/>;
```

## Values and presentation

- Single selection uses a string; `""` represents no selection. Multiple
  selection uses a readonly string array; `[]` represents no selection.
  `onValueChange` receives the corresponding type.
- Option values infer the allowed string union. Preserve literals in reusable
  option arrays with `as const satisfies ReadonlyArray<SelectMenuOption>`, or
  annotate them with `SelectMenuOption<YourValueUnion>`. Single callbacks receive
  that union plus `""`; multiple callbacks receive a readonly array of the union.
  `value` and `defaultValue` cannot widen the inferred union to accept unrelated
  strings. You can also specify `SelectMenu<YourValueUnion>` or
  `SelectMenuProps<YourValueUnion>` explicitly. Arrays already widened to
  `SelectMenuOption<string>` intentionally allow any string at compile time;
  runtime membership validation still applies.
- Provide `value` and `onValueChange` for controlled selection. Without `value`,
  the picker owns selection, initialized by `defaultValue`. Controlled values
  remain authoritative even if the parent doesn't accept a proposed selection.
- Keep the selection mode and controlled/uncontrolled mode fixed after mounting.
  Use a new React `key` when changing either mode.
- Each option has a unique, non-empty `value`, a meaningful `label`, and optional
  decorative `icon` and `disabled` state. Selected values must exist in `options`
  and must not repeat. Invalid options or values throw explicit errors.
  When removing selected options, update the selection in the same render.
- The display is read-only. Opening the menu keeps selected labels visible;
  multiple selections are toggled in the menu rather than removed with chips.
- `color="standard"` (default) or `color="vibrant"` selects the popup's vertical-menu
  color scheme. The outlined field remains unchanged. Options form one continuous
  list; groups, gaps and dividers are reserved for [command menus](menus.md).
- `placeholder` defaults to `"Select an option"` or `"Select options"`;
  `emptyText` defaults to `"No options available."`. Non-empty placeholders
  keep the label floated.

Complex interaction state belongs to the Mutative-backed `useLocalSlice`:
open state, active option, uncontrolled values, letter-jump buffer/timing, touched
state and validation feedback. Controlled values come directly from props.
The [Controlled story](../src/shared/components/select-menu/index.stories.tsx)
shows a parent using the same hook to own multiple selection.

## Keyboard and accessibility

The read-only native input owns the visible label and select-only `combobox` semantics.
Its `aria-controls` points to the `listbox`; `aria-activedescendant` identifies
the active enabled option while DOM focus stays on the input.
Active-option outlines appear only during keyboard navigation and disappear on
pointer interaction. The picker tracks this locally because browsers also match
`:focus-visible` on a read-only input focused by clicking.

- Click the field or its expand button to toggle the menu.
- Arrow Down opens at the selected or first enabled option; Arrow Up opens at
  the last enabled option. While open, arrows move without changing selection,
  skip disabled options and stop at the ends.
- Enter or Space chooses the active option, or opens a closed menu. Single selection
  closes; multiple selection toggles the option and stays open.
- Home/End move to the first/last enabled option.
- Letters open the menu and jump to a matching label prefix. Repeated letters
  cycle through matches; characters entered within 500ms form a prefix.
  Matching ignores case and accents, skips disabled options, and never filters.
- Escape closes without changing saved values. Tab closes
  without trapping focus. Composition and Ctrl/Meta shortcuts aren't intercepted.
- Decorative leading checkmarks indicate selected options, with `aria-selected`
  exposing the same state. There are no nested interactive controls. Exiting content becomes
  inert and ARIA-hidden immediately.

The top-layer surface uses a **manual native popover**. Outside pointer/focus
interactions and Escape dismiss it. The field and its arrow are one invoker area
even though they sit outside the top-layer surface.
Shared [browser initialization](browser-polyfills.md) supplies the popover fallback.
The surface anchors below the complete field, keeping supporting text visible.
CSS anchors handle placement; the shared popover geometry helper supplies
viewport clamping and RTL placement when anchor positioning is unavailable.

## Forms and validation

An inert, hidden native `select` owns `name`, `form`, selected values and
`required` validation. The display text isn't submitted in place of option values.
Multiple selections produce repeated form entries, in
option order, as a native multiple select does.

Required feedback starts neutral. After an invalid submit, the picker displays
the browser's localized validation message, links it to the input, exposes
`aria-invalid`, and focuses/opens only the first invalid field. Once a value is
selected, that generated error disappears. An explicit `error` prop overrides
generated feedback and supporting text; callers own validation beyond `required`.

Native form reset restores uncontrolled defaults, closes the menu and clears feedback.
Canceled reset preserves selection; controlled values stay unchanged unless the
parent updates them. Reset restoration waits until event cancellation and the
browser's reset action finish, then reapplies the effective native selection
even when React's controlled value hasn't changed.

`disabled` prevents focus and interaction. `aria-disabled` prevents editing and
selection while retaining input focus. Both disable the native bridge and omit
its values from form data; native disabled fieldsets also apply.
Input refs and ordinary input focus/keyboard props reach the read-only display.
`className`, `style` and `dir` apply to the whole picker.

## MD3 measurements and roles

| Part                    | Measurement / token                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| Outlined field          | 56px default height, 1px resting / 2px focus outline, 4px corners                                            |
| Floating label / input  | Body-small 12px/16px / body-large 16px/24px                                                                  |
| Menu                    | Surface-container-low or tertiary-container, level-2 elevation, large (16px) corners, 2px vertical padding   |
| Option row              | 48px default minimum height, 12px padding, 4px horizontal inset; 4px inner / 12px outer corners              |
| Icons / gaps            | 20px icons, 8px label gaps                                                                                   |
| Selected option         | Standard: tertiary-container / on-tertiary-container; vibrant: tertiary / on-tertiary; medium (12px) corners |
| Unselected text / icons | Standard: on-surface / on-surface-variant; vibrant: on-tertiary-container                                    |
| Active option           | Scheme-specific focus layer, 3px outline; selected-content outline when selected                             |
| Width                   | Matches the field, constrained to viewport width minus 16px                                                  |

The field retains 48px/56px/64px density presets. Rows are 48px at compact/default
density and 56px at large density, preserving the minimum target. Larger text grows
fields and rows; long option labels wrap. The read-only display retains the full
selected text even in narrow layouts. Forced
colors preserve selection and focus. Shared menu motion fades/slides the popup
and smoothly transitions option colors, state layers and corners. Reduced motion
retains fades/color feedback but removes the slide, corner interpolation and arrow rotation.
Options without an existing icon expand/collapse the checkmark's 20px slot and
8px spacing on the fast spatial spring. Existing icons keep their fixed-width
slot when replaced by a checkmark; reduced motion makes slot changes immediate.
Option presses use the shared bounded ripple without moving focus off the
combobox. Reduced motion uses static press feedback.

The popup shares the [vertical-menu styling](menus.md#styling-and-references)
with command menus, without sharing their interaction or grouping APIs.
State layers use on-surface to preserve text contrast across both schemes;
selected focus rings use the selected foreground so medium/high contrast
palettes keep a discernible ring.
Project fonts, beveled corner treatment and the outlined field's existing shape are retained.

## References

- [Official MD3 vertical menus](https://m3.material.io/components/menus/specs)
- [Vertical-menu measurements and color mappings](menus.md#styling-and-references)
- [WAI-ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)
- [WAI-ARIA listbox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)
- [Text-field measurements and color roles](text-fields.md)
