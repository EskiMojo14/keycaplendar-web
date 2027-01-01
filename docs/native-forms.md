# Native forms

Application forms use [Formisch](https://formisch.dev/), which owns form state,
schema validation, submission and reset. Shared fields fit into that model in
two ways.

## Reading values

Read values that a component renders from `f.useField(form, { path }).input`, or
from `<f.Field>` where a hook can't be called. Don't use `f.getInput` for them:
React Compiler can cache its result against `form`, which never changes, and
leave the old value on screen. Use `f.getInput` in event handlers and other code
that runs outside render, or for a value needed only when a component mounts,
such as a dialog's initial input.

Only the component that calls `useForm`, `useField` or a render prop of `Field`
re-renders when form state changes. Pass state such as `isSubmitting` to other
components as its own prop, as `DataFormDialog` requires: the store keeps the same
identity, so a component given only the store shows stale state.

## Native inputs

Text fields, checkboxes, radio buttons, switches and `FileInput` wrap a real
input. They keep native `name`, `form`, `defaultValue`/`defaultChecked`,
constraint validation, submission and reset, so they work controlled or
uncontrolled. `FileInput` also clears its drop feedback when its form resets.

## Composite fields

These fields combine several controls or keep a draft that differs from their
value. They are controlled only: `value` and `onValueChange` are required, and
they render no hidden submission inputs.

| Field                                               | Value                                                 |
| --------------------------------------------------- | ----------------------------------------------------- |
| Markdown editor                                     | Markdown source                                       |
| Autocomplete                                        | Selected option value, or an array for `multiple`     |
| DateField / DockedDatePicker / ResponsiveDatePicker | `YYYY-MM-DD`, or `null`                               |
| ImpreciseDatePicker                                 | First day of the selected month, quarter or year      |
| PrecisionDatePicker                                 | ISO date plus a separately controlled `precision`     |
| TimeField                                           | 24-hour `HH:mm`, or `null`                            |
| ColorPicker / ColorField                            | Lowercase `#rrggbb`                                   |
| Slider / RangeSlider                                | A number, or an ordered `[start, end]` pair           |
| FileOrUrlInput                                      | A `File` or URL string, according to the selected tab |
| SearchBar / SearchSuggestions                       | The query string, with a native `onChange` event      |

The parent owns the value, so it also owns submission and reset: read the value
from form state, and reset by setting it. Pass `field.props.ref` from Formisch
as `ref` so a schema error can focus the field. Text-entry composites forward
`ref` to their first visible input; `PrecisionDatePicker` and
`ImpreciseDatePicker` move it to the active input when precision changes.

A native `reset` event leaves a composite field's value unchanged and emits no
change callbacks. React Aria resets sliders and comboboxes to their mount-time
values during reset dispatch, and fires a separate change for each range thumb
from the same stale value. `useNativeFormReset` therefore marks a reset as
pending from a capture listener on the control's root node. Slider, RangeSlider
and Autocomplete ignore changes while it is pending. After a reset that no
listener cancels, Autocomplete restores its native `<select>` and closes its
menu, and `FileOrUrlInput` restores its file.

Calendar grids, `ModalDatePicker`, `DateRangePicker` and `TimePicker` are
editing surfaces inside these fields, not fields of their own.

## Draft validity

A date or time field can hold text that is not a value yet, such as an
impossible date, a date outside its bounds or half of a month/year pair. The
field reports `null` and keeps the draft, so the schema alone cannot tell an
invalid draft from an empty field.

Date fields, `ImpreciseDatePicker` and `TimeField` therefore keep native
constraint validity on their inputs (`required`, `setCustomValidity`) and route
`invalid` events to the visible control. The keyset form calls
`reportInvalidDateDraft` before submitting, which reports the first invalid
draft inside the date sections. `FileOrUrlInput` likewise reveals an invalid
URL draft hidden behind its File tab, or either source's retained value while
`error` is set. It does this from a `submit` capture listener, before a form
library focuses its own errors. When native validation fails, the browser
cancels submission before `submit` fires, so the URL input's `invalid` handler
reveals and reports the draft instead.

Disabled fields and fields inside a disabled fieldset skip validation and
ignore input.
