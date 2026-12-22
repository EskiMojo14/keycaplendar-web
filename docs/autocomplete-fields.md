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

const [profile, setProfile] = useState<(typeof options)[number]["value"] | "">("cherry");
const [profiles, setProfiles] = useState<ReadonlyArray<(typeof options)[number]["value"]>>([
  "cherry",
  "sa",
]);

<AutocompleteField
  label="Profile"
  options={options}
  value={profile}
  onValueChange={setProfile}
  supportingText="Choose a profile."
/>;

<AutocompleteField
  label="Profiles"
  options={options}
  multiple
  value={profiles}
  onValueChange={setProfiles}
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
  `value` cannot widen the inferred union to accept unrelated
  strings. You can also specify `AutocompleteField<YourValueUnion>` or
  `AutocompleteFieldProps<YourValueUnion>` explicitly. Arrays already widened to
  `AutocompleteFieldOption<string>` intentionally allow any string at compile time;
  runtime membership validation still applies.
- Selection is controlled: `value` and `onValueChange` are required, and `value`
  remains authoritative even if the parent doesn't accept a proposed selection.
  Changing the controlled selection closes the single-selection menu and restores
  the new labels, discarding any pending query.
- Keep `allowUnknown` and selection mode fixed after mounting. Use a new React
  `key` when changing either.
- Each option has a unique, non-empty `value`, a meaningful `label`, and optional
  decorative `icon` and `disabled` state. Selected values must exist in `options`
  unless `allowUnknown` is true, and must not repeat. Multiple values cannot
  include the empty string. Invalid options or values throw explicit errors.
  When removing selected options, update the selection in the same render.
- Selected options replace their decorative `icon` with a checkmark. Supply an
  empty icon slot for options without an icon when their labels must align.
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
- `variant="filled"` (default) or `variant="outlined"` selects the field style.
  `color="standard"` (default) or `color="vibrant"` independently selects the popup's
  vertical-menu color scheme. Give options a `group` string
  to display and announce a labelled group. Groups follow first appearance,
  retain their options' relative order and are separated by dividers; ungrouped
  options form their own group. Searching still matches option labels.
- `placeholder` defaults to `"Select an option"` or `"Select options"`;
  `emptyText` defaults to `"No matching options."`. Non-empty placeholders
  keep the label floated.
- The suggestion list opens below the whole field, including supporting or
  error text, so the message remains visible. It flips above when that gives
  more room and the capped list does not fit below. The list scrolls within
  roughly eight standard-height options, or less when viewport space is limited.

## Freeform autocomplete

Set `allowUnknown` to accept text outside the options. `value` and
`onValueChange` then use `string` for single selection or
`ReadonlyArray<string>` for multiple selection, rather than the inferred option
union. The default remains `allowUnknown={false}`.

```tsx
<AutocompleteField
  label="Profile or custom name"
  options={options}
  allowUnknown
  value={profileName}
  onValueChange={setProfileName}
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
demonstrate both modes. Saved unknown values have options in the hidden native
`<select>` so required validation still works; they are not added to the
suggestion list.

React Stately's `useComboBoxState` owns the option collection, filtering,
open state and selection manager. React Aria's `useComboBox`, `useListBox`,
`useOption` and `useButton` supply keyboard navigation, virtual focus,
selection interactions and accessible relationships. `useOverlay` handles
outside dismissal. The existing native popover and MD3 styles own presentation.

The adapter retains the string-valued public API, default comma-separated display,
exact-label/freeform commits, feedback and native validation bridge. Its local
React state stores a pending query and validation feedback. A null query derives
the display directly from the selected labels in `value`. Input changes explicitly open the
menu, so library-internal input resets cannot reopen it or overwrite a draft.
The [Controlled story](../src/shared/components/text-field/autocomplete-field/index.stories.tsx)
shows a parent using `useLocalSlice` to own multiple selection.

## Large lists

TanStack Virtual renders only the suggestion rows near the visible part of the
popup, so lists with hundreds or thousands of options stay cheap to mount,
open and filter. Group headings and options are flat, absolutely positioned
rows measured as they render. While the popup is closed it has no size, so
the virtualizer assumes its tallest open height and falls back to estimated
row sizes; opening then shows a full first screen of rows straight away.

The virtually focused option is always rendered, even outside the visible
range, so `aria-activedescendant` never references a missing element. Options
expose `aria-posinset` and `aria-setsize` for their place in the whole filtered
list. Page Up and Page Down use a layout delegate built from the virtualizer's
measurements instead of rendered rows. Each run of rendered rows from the same
group sits in a `display: contents` element with `role="group"` and the group's
name, so options keep their labelled group without affecting the virtual
layout; the visible group headings are decorative. The menu's first and last
row corners follow each group's first and last options rather than DOM order.

The hidden native `select` holds `<option>` elements for the selected values
only, rather than every suggestion.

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
The surface anchors to the whole field, including supporting or error text.
CSS anchors handle placement; the shared popover geometry helper supplies
viewport clamping and RTL placement when anchor positioning is unavailable.

## Forms and validation

An inert, hidden native `select` mirrors the selected values and owns
`required` validation, so an invalid form submission can report and focus the
field.

Required feedback starts neutral. After an invalid submit, the picker displays
the browser's localized validation message, links it to the input, exposes
`aria-invalid`, and focuses/opens only the first invalid field. Once a value is
selected, that generated error disappears. An explicit `error` prop overrides
generated feedback and supporting text; callers own validation beyond `required`.

`disabled` prevents focus and interaction. `aria-disabled` prevents editing and
selection while retaining input focus. Both disable the native bridge, so the
field skips validation; native disabled fieldsets also apply.
Input refs and ordinary input focus/keyboard props reach the editable display.
`className`, `style` and `dir` apply to the whole picker.

## MD3 measurements and roles

| Part                    | Measurement / token                                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| Field                   | 56px default height, 1px resting / 2px focus outline or indicator, 4px top corners                           |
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
colors preserve selection and focus. The popup fades without sliding over the field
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
Project fonts and squircle corner treatment are retained.

## References

- [Official MD3 vertical menus](https://m3.material.io/components/menus/specs)
- [Official MD3 menu accessibility](https://m3.material.io/components/menus/accessibility)
- [React Aria useComboBox](https://react-aria.adobe.com/ComboBox/useComboBox)
- [Vertical-menu measurements and color mappings](menus.md#styling-and-references)
- [WAI-ARIA combobox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/)
- [WAI-ARIA listbox pattern](https://www.w3.org/WAI/ARIA/apg/patterns/listbox/)
- [Text-field measurements and color roles](text-fields.md)
