# Native forms

Shared form fields use real HTML controls for `FormData`, constraint validation
and form association. No React form library is required.

## Values and submission

Use `name` to include a field in submission. Use `form="form-id"` when the field
is outside its form. Optional empty date/time fields submit `""`; disabled fields
and controls inside a disabled fieldset are omitted.

| Field                                               | Submitted value                                                |
| --------------------------------------------------- | -------------------------------------------------------------- |
| Text field / Markdown editor                        | Text, including Markdown source while Preview is open          |
| Autocomplete                                        | Selected option value; repeated entries for multiple selection |
| DateField / DockedDatePicker / ResponsiveDatePicker | `YYYY-MM-DD`                                                   |
| ImpreciseDatePicker                                 | First day of the selected month, quarter or year               |
| PrecisionDatePicker                                 | ISO date under `name`, precision under `${name}_precision`     |
| TimeField                                           | 24-hour `HH:mm`, regardless of its display cycle               |
| ColorPicker                                         | One lowercase `#rrggbb` value                                  |
| Slider / RangeSlider                                | One numeric string, or two ordered entries with the same name  |
| Checkbox / radio / switch                           | Native checked-value semantics; unchecked controls are omitted |
| FileInput                                           | Native `File` entries                                          |
| FileOrUrlInput                                      | One native `File` or URL string, according to the selected tab |

Use `FormData.getAll(name)` for multi-value controls. `FormData` construction
does not validate; native submission or `requestSubmit()` does. Server-side
validation is still required.

`PrecisionDatePicker` accepts `precisionName` to override its precision entry's
name. It resets both uncontrolled values to `defaultValue` and
`defaultPrecision`, without change callbacks. See
[Precision date picker](date-time-pickers.md#precision-date-picker).

Calendar grids, `ModalDatePicker`, `DateRangePicker` and `TimePicker` are
controlled editing surfaces, not independently submitted fields. Their callers
own the value and its form representation. The date/time field wrappers own
submission and validation.

## State and reset

Composite fields accept optional `value`, `defaultValue` and `onValueChange`:

```tsx
<form action="/save-details" method="post">
  <DockedDatePicker name="departure" defaultValue="2026-12-02" required />
  <TimeField name="time" defaultValue="14:30" />
  <MarkdownEditor label="Description" name="description" defaultValue="" />
  <button type="submit">Save details</button>
  <button type="reset">Reset</button>
</form>
```

Omit `value` to let a field own its state. Reset restores its `defaultValue`,
clears editing drafts and generated feedback, and closes picker dialogs.
`ColorPicker` defaults to black; date/time fields and Markdown start empty.
Sliders retain their documented minimum/full-range defaults.

A controlled `value` stays authoritative on reset; change it in the parent's
`onReset` handler when necessary. Reset does not emit value-change callbacks,
and cancelled resets preserve the current value and draft. Keep a field in the
same controlled or uncontrolled mode throughout its mounted lifetime.

## Validation and focus

Use native constraints such as `required`, `minLength`, `maxLength`, date bounds
and unavailable dates. Composite controls route invalid focus to their visible
field. Invalid Markdown in Preview switches to Edit before focusing its textarea.
When several controls are invalid, a hidden date/time validation bridge does not
steal focus from an earlier invalid field.

`useNativeFormValue` implements state ownership and builds on
`useNativeFormReset`. The reset listener captures events at the control's root,
checks its actual `.form`, then defers restoration to the next task. This allows
later listeners to cancel and lets native reset finish first. During dispatch it
suppresses library-generated changes, including React Aria's per-thumb slider
reset callbacks, so a range restores both endpoints together without callbacks.
Pending reset work is cleaned up on unmount.

[React Aria's reset helper](https://github.com/adobe/react-spectrum/blob/main/packages/react-aria/src/utils/useFormReset.ts)
currently restores values during form event dispatch. Revisit the slider guard
when upstream supports late reset cancellation and atomic, callback-free range
restoration; the application adapter avoids patching the dependency.

Native inputs that already own their value do not need this adapter.
`FileInput` uses just the reset hook to clear drop feedback. Autocomplete retains
its existing native-select bridge and reset handling.

See **Components/Forms/Native forms** in Storybook for an interactive submission,
validation, disabled-fieldset and reset example.
