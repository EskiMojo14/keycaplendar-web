# Native forms

Application forms use [Formisch](https://formisch.dev/), which owns form state,
schema validation, submission and reset. Shared fields fit into that model in
two ways.

## Native inputs

Text fields, checkboxes, radio buttons, switches and `FileInput` wrap a real
input. They keep native `name`, `form`, `defaultValue`/`defaultChecked`,
constraint validation, submission and reset, so they work controlled or
uncontrolled and need no adapter.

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
URL draft when its form submits.

Disabled fields and fields inside a disabled fieldset skip validation and
ignore input.
