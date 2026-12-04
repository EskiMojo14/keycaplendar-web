# Autocomplete fields

`AutocompleteField` is a specialized single-line text field with an MD3 suggestion list.
Selected labels appear in the field, comma-separated by default for multiple selection.
Typing directly in that field filters option labels without changing saved values.
There is no separate search input or chip group.

```tsx
import { AutocompleteField } from "#/shared/components/text-field";
import type { AutocompleteFieldOption } from "#/shared/components/text-field";

const options = [
  { value: "cherry", label: "Cherry" },
  { value: "sa", label: "SA" },
  { value: "kat", label: "KAT", disabled: true },
] as const satisfies ReadonlyArray<AutocompleteFieldOption>;

<AutocompleteField
  label="Profile"
  name="profile"
  options={options}
  defaultValue="cherry"
  supportingText="Choose a profile."
/>;

<AutocompleteField
  label="Profiles"
  name="profiles"
  options={options}
  multiple
  defaultValue={["cherry", "sa"]}
  formatSelection={(selected) => `${selected.length} profiles selected`}
  required
/>;
```

## Values and presentation

- Single selection uses a string; `""` represents no selection. Multiple
  selection uses a readonly string array; `[]` represents no selection.
  `onValueChange` receives the corresponding type.
- By default, option values infer the allowed string union. Preserve literals in reusable
  option arrays with `as const satisfies ReadonlyArray<AutocompleteFieldOption>`, or
  annotate them with `AutocompleteFieldOption<YourValueUnion>`. Single callbacks receive
  that union plus `""`; multiple callbacks receive a readonly array of the union.
  `value` and `defaultValue` cannot widen the inferred union to accept unrelated
  strings. You can also specify `AutocompleteField<YourValueUnion>` or
  `AutocompleteFieldProps<YourValueUnion>` explicitly. Arrays already widened to
  `AutocompleteFieldOption<string>` intentionally allow any string at compile time;
  runtime membership validation still applies.
- Provide `value` and `onValueChange` for controlled selection. Without `value`,
  the picker owns selection, initialized by `defaultValue`. Controlled values
  remain authoritative even if the parent doesn't accept a proposed selection.
  Changing the controlled selection closes the single-selection menu and restores
  the new labels, discarding any pending query.
- Keep `allowUnknown`, selection mode and controlled/uncontrolled mode fixed after mounting.
  Use a new React `key` when changing either mode.
- Each option has a unique, non-empty `value`, a meaningful `label`, and optional
  decorative `icon` and `disabled` state. Selected values must exist in `options`
  unless `allowUnknown` is true, and must not repeat. Multiple values cannot
  include the empty string. Invalid options or values throw explicit errors.
  When removing selected options, update the selection in the same render.
- Opening the menu keeps selected labels visible and selects the display text
  so the next edit replaces it with a query. Queries match label substrings,
  ignoring case, accents and surrounding whitespace. Disabled matching options
  remain visible but cannot be chosen.
- In multiple mode, `formatSelection={(selected) => ...}` can replace the
  selected labels with a plain-text summary. It receives `{ value, label }`
  pairs in selection order, including unknown values when allowed. It also
  receives an empty array when nothing is selected; return `""` to show the
  placeholder. Search still matches option labels, and the summary is
  selected for replacement when editing begins. Choose a summary that makes
  the selection understandable without relying on colour.
- In the default mode, `onValueChange` receives only committed option values, never raw query text.
  Click chooses an enabled result; Enter chooses the virtually focused result.
  Typing clears virtual focus, so use an arrow before Enter to choose a filtered
  result. Blur or Tab also commits a unique,
  exact enabled-label match; partial, unknown, disabled or ambiguous labels
  restore the saved display without calling the callback.
- An exact match on blur adds a missing value in multiple mode; it never toggles
  an already selected value off. Explicit choices still toggle multiple values.
  After a choice, the query clears and the full list and saved labels return.
- Escape cancels the query without changing saved values. Controlled selection
  remains authoritative even when a parent rejects a proposed value.
- `color="standard"` (default) or `color="vibrant"` selects the popup's vertical-menu
  color scheme. The outlined field remains unchanged. Options form one continuous
  list; groups, gaps and dividers are reserved for [command menus](menus.md).
- `placeholder` defaults to `"Select an option"` or `"Select options"`;
  `emptyText` defaults to `"No matching options."`. Non-empty placeholders
  keep the label floated.
- The suggestion list opens below the whole field, including supporting or
  error text, so the message remains visible. It can flip above the field
  when the viewport has insufficient room below.

## Freeform autocomplete

Set `allowUnknown` to accept text outside the options. `value`, `defaultValue`
and `onValueChange` then use `string` for single selection or
`ReadonlyArray<string>` for multiple selection, rather than the inferred option
union. The default remains `allowUnknown={false}`.

```tsx
<AutocompleteField
  label="Profile or custom name"
  name="profile"
  options={options}
  allowUnknown
  defaultValue="Custom"
/>
```

Typing is still a draft, not a callback. Enter or blur commits unknown text
verbatim; a unique exact enabled-label match commits its option value instead.
Arrows or a click explicitly choose a suggested option. Disabled and ambiguous
known labels are not treated as unknown values. Empty text clears single
selection; in multiple mode it adds nothing. Re-entering a saved value on blur
does not duplicate or toggle it off.

Known saved values display their option labels; unknown saved values display
their text. The [Autocomplete stories](../src/shared/components/text-field/autocomplete-field/index.stories.tsx)
demonstrate both modes. Saved unknown values have native form-bridge options so
submission, required validation and reset still work; they are not added to the
suggestion list. Known options submit in option order, followed by unknown values
in their saved order.

React Stately's `useComboBoxState` owns the option collection, filtering,
open state and selection manager. React Aria's `useComboBox`, `useListBox`,
`useOption` and `useButton` supply keyboard navigation, virtual focus,
selection interactions and accessible relationships. `useOverlay` handles
outside dismissal. The existing native popover and MD3 styles own presentation.

The adapter retains the string-valued public API, default comma-separated display,
exact-label/freeform commits, feedback and native form bridge. Its local React
state stores uncontrolled values, a pending query and validation feedback.
A null query derives the display directly from effective selected labels;
controlled values come directly from props. Input changes explicitly open the
menu, so library-internal input resets cannot reopen it or overwrite a draft.
The [Controlled story](../src/shared/components/text-field/autocomplete-field/index.stories.tsx)
shows a parent using `useLocalSlice` to own multiple selection.

## Keyboard and accessibility

The editable native input owns the visible label and `combobox` semantics,
with `aria-autocomplete="list"`.
Its `aria-controls` points to the `listbox`; `aria-activedescendant` identifies
the active option while DOM focus stays on the input.
Active-option outlines appear only during keyboard navigation and disappear on
pointer interaction or text editing. React Aria supplies keyboard modality,
separately from the input's native focus indicator.

- Click the field to open the menu; clicking within an open field keeps it open
  for editing. Its expand button toggles the menu.
- Opening through the field, its arrow, Arrow Down, Arrow Up or Enter starts
  virtual focus at the first enabled option, following MD3's initial-focus
  requirement.
  While open, arrows move without changing selection, skip disabled options
  and stop at the ends.
- Enter chooses the active enabled option, or opens a closed menu. Single selection
  closes; multiple selection toggles the option and stays open.
- Printable characters, including Space, edit the query and open the filtered
  menu. Home/End, cursor movement, text selection and Ctrl/Meta shortcuts retain
  native input editing behavior. Typing clears virtual focus; the first Down/Up
  after typing targets the first/last enabled result.
- Escape closes and restores saved labels. Tab leaves without trapping focus
  and finalizes an exact label on blur. Composing Enter/Escape are not intercepted.
- Empty results announce `emptyText` through a native status output.
- While open, React Aria hides unrelated content from assistive technology.
  Tab still moves to the next control and dismisses the menu; outside pointer
  controls remain visible and clickable.
- Decorative leading checkmarks indicate selected options, with `aria-selected`
  exposing the same state. There are no nested interactive controls. Exiting content becomes
  inert and ARIA-hidden immediately.

The top-layer surface uses a **manual native popover**. Outside pointer/focus
interactions and Escape dismiss it. The field and its arrow are one invoker area
even though they sit outside the top-layer surface.
Shared [browser initialization](browser-polyfills.md) supplies the popover fallback.
The surface anchors to the outlined input, so supporting text does not add a gap
between the field and the suggestion list.
CSS anchors handle placement; the shared popover geometry helper supplies
viewport clamping and RTL placement when anchor positioning is unavailable.

## Forms and validation

An inert, hidden native `select` owns `name`, `form`, selected values and
`required` validation. The display text isn't submitted in place of option values.
In freeform mode, committed unknown text is submitted as its value.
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
Input refs and ordinary input focus/keyboard props reach the editable display.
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
fields and rows; long option labels wrap. The display retains the full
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
Project fonts, squircle corner treatment and the outlined field's existing shape are retained.

## Migration from letter-jump navigation

The component and selection API are unchanged; no new `SelectField` is needed.
Callers relying on select-only keyboard behavior should account for the editable
field: letters filter instead of jumping, Space inserts text instead of selecting,
and Home/End edit the input instead of navigating options. Use arrows and Enter
to choose a result. `onValueChange` also runs when an exact label is finalized
on blur; it still receives the same inferred option-value union or readonly array.
The default empty message is now `"No matching options."`.

## Migration to React Aria

The component props and form values are unchanged. MD3 appearance, filtering,
single/multiple selection and freeform commits remain application contracts.
Keyboard tests and callers should account for these interaction changes:

- Opening starts at the first option, rather than a selected or last option.
- Filtering clears virtual focus instead of implicitly activating a result.
  Use arrows before Enter; exact labels still commit on Tab or blur.
- A new controlled single value closes the menu and discards a pending query.

Browser tests for outside pointer dismissal use visible text to find the
outside control, since React Aria temporarily removes it from the accessibility
tree while the menu is open.

## References

- [Official MD3 vertical menus](https://m3.material.io/components/menus/specs)
- [Official MD3 menu accessibility](https://m3.material.io/components/menus/accessibility)
- [React Aria useComboBox](https://react-aria.adobe.com/ComboBox/useComboBox)
- [Vertical-menu measurements and color mappings](menus.md#styling-and-references)
- [WAI-ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)
- [WAI-ARIA listbox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)
- [Text-field measurements and color roles](text-fields.md)
