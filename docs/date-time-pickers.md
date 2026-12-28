# Date and time pickers

The shared date and time pickers follow Material Design 3 layouts and use
en-GB formatting. Their values remain timezone-independent strings:

- Dates use `YYYY-MM-DD`.
- Times use 24-hour `HH:mm`.
- Date ranges use `{ start, end }`, with each endpoint a `YYYY-MM-DD` value or
  `null` while the range is incomplete.

Stored dates must be real Gregorian calendar dates in exactly `YYYY-MM-DD`
form, with years from 0001 to 9999 and zero-padded month and day.
`parseIsoDate` rejects alternate formats, surrounding whitespace and impossible
dates. Parsing and formatting preserve the original calendar day even in time
zones that skipped that day; a date value is not a timestamp.

Inside the date pickers, dates are timezone-independent `CalendarDate` values
from `@internationalized/date`, which the React Aria and React Stately date
grids also use. Props and callbacks use ISO strings, and typed dates use en-GB
formatting. Calendar navigation, headings, selection
and range ordering use the civil day even when a local time zone skipped it.
React Aria labels days through the local time zone, so `CalendarDay` corrects
the label of a skipped day. CI tests this in Pacific/Apia.

Selected calendar days, months, years and range dates use emphasized body-large
typography; selected AM/PM buttons use emphasized title-medium. All these labels
use `WillEmphasize`, which reserves both widths and owns smooth typography
transitions unless reduced motion is requested. Their fixed-size controls and
grid tracks retain the existing picker layout. See
[Selection typography](selection-typography.md).

Committing a changed date, complete range or time gives a preference-gated
`light` haptic, without sound. Calendar navigation, draft edits, clock
movements, typing, cancellation and unchanged confirmation stay quiet.
Docked calendars confirm when a day is chosen; modal pickers confirm on
Save/OK or the date grid's Enter action. Controlled updates never trigger
feedback. See [Haptics](haptics.md).

## Date picker variants

Import from `#/shared/components/date-time-pickers/date-picker`:

- `DateField` provides an editable date field and a button that opens a modal
  calendar.
- `ModalDatePicker` provides the controlled modal picker. Its combined month
  and year button asks for a year, then a month.
- `DockedDatePicker` provides an editable en-GB date field with an anchored
  calendar popover. Clicking the field opens the calendar without moving
  focus out of the text input. Keyboard users can tab to the calendar button
  to open it.
- `ResponsiveDatePicker` accepts the same props as `DateField` and
  `DockedDatePicker`. It renders the docked picker on laptop and desktop
  windows (the `--laptop` breakpoint, 1240px and wider) and `DateField` on
  smaller windows. Server rendering cannot measure the window, so the server and
  first client render use `DateField`; wider windows switch to the docked
  picker after hydration. While its input has focus, the picker keeps the
  current variant, so a resize can't discard focus or a typed draft; it
  switches once blur has committed the draft.
- `DateRangePicker` provides the range dialog with start/end fields and
  scrollable months.

`DateField`, `DockedDatePicker` and `ResponsiveDatePicker` accept a decorative
`leadingIcon` React node. The calendar action remains at the trailing edge.
`ModalDatePicker` and `DateRangePicker` also accept it for their text-entry
fields; the range picker applies it to both start and end dates.

Set `textFieldVariant="outlined"` on a date field or picker to use outlined
text fields; the default is `"filled"`. `ModalDatePicker` and
`DateRangePicker` render their text entry inside a dialog, so they default to
`"outlined"` instead. A `DateField` passes its own `textFieldVariant` to its
modal only when one is set. `ImpreciseDatePicker` and
`PrecisionDatePicker` apply it to all their date fields, including when
precision or responsive layout changes. `TimeField` accepts the same option
for its field; the clock picker's own time-entry controls are separate.

Below 600px (the `--phone` breakpoint), MD3 recommends a full-screen modal on
compact windows, so the modal and range dialogs fill the window with no corner
radius or shadow. The modal picker replaces Cancel and OK with a close icon
and a Save button in a 56px row, and indents its title and headline by 64px to
align after the close icon. The range header always uses this layout: a 56px
close/Save row and a 128px header, with a label-large title and title-large
headline in `on-surface-variant`. Both keep the date picker container color
(`surface-container-high`), following Compose's full-screen `DateRangePicker`
sample instead of the generic full-screen dialog's `surface`.
On larger screens, the range calendar uses the same 360px dialog width as the
single-date calendar and scrolls inside a compact surface.

For example:

```tsx
import { useState } from "react";

import { DateField } from "#/shared/components/date-time-pickers/date-picker";
import type { IsoDate } from "#/shared/components/date-time-pickers/date-picker";

function DepartureDate() {
  const [date, setDate] = useState<IsoDate | null>("2026-12-02");

  return <DateField label="Departure date" value={date} onValueChange={setDate} />;
}
```

`min` and `max` are inclusive ISO dates. `isDateDisabled` receives an ISO date
and returns `true` when the date cannot be selected. They apply to both calendar
selection and typed input. Pointer selection updates the modal and range drafts;
the docked picker commits immediately when a day is chosen. On the single-date
grid, Enter saves and closes. In the modal, Space changes the draft without
closing it. The range grid uses Enter or Space to choose either endpoint and
the Save button to confirm the range.
Clearing an optional date field commits `null` and submits an empty string.
A `required` date field instead reports a required-value error.
Month and year arrows keep navigation in the requested period when it contains
a selectable date. If it does not, they skip ahead or back to the next
selectable date in that direction without changing the selection.
The [Material calendar keyboard model](https://m3.material.io/components/date-pickers/accessibility)
uses arrows to move between dates, Page Up/Down to move a month, and
Shift+Page Up/Down to move a year. Home and End go to the ends of the month.
In single-date grids, Shift+M and Shift+Y open the month and year choices.
Single-date keyboard navigation skips unavailable dates and moves its tab stop
to the nearest available date if the bounds or availability change. In the
scrolling range grid, unavailable dates can receive focus but cannot be chosen.

Typed dates use the fixed `dd/mm/yyyy` en-GB order, with optional day and month
padding and surrounding whitespace. The shared parser accepts four-digit
years from 1000 to 9999 before applying the picker bounds. It treats empty or
whitespace-only typed input as an empty result, not invalid-date feedback.
The calendar starts weeks on Monday. The modal supports a calendar
view and a text-entry view. The range dialog lets users select a start date and
then an end date. The calendar opens at the selected start month or the closest
allowed month to today. Scroll up for earlier months and down for later
months, within `min` and `max` (1900 to
2100 by default). You can also tab to the calendar and scroll with the keyboard,
or switch to text input to jump to a distant date. Selecting a day doesn't
reset the scroll position. TanStack Virtual renders only nearby months and keeps the month
containing the grid's keyboard focus mounted while scrolling. The month
list stays height-constrained during the mode morph, even when the dialog's
own size caps are temporarily lifted.
The headline shows both years for a range that crosses a year boundary.
The range band shares the selected date's height and joins behind each endpoint
at its center, so the selected date itself defines the rounded end shape.
Calendar month and year navigation slides in the direction of travel, while
switching calendar views cross-fades. Switching between calendar and input mode
fades the content below the header through while the dialog surface morphs
between the two sizes, including between the phone full-screen layout and the
basic input dialog. The morph uses Web Animations rather than a scoped View
Transition, which would hold the picker at its old size until it finished. The
modal and docked picker use spring-based entry and exit motion. Reduced-motion
preferences remove spatial transitions and switch modes immediately, and
browsers without scoped View Transitions update calendar content immediately.
The docked surface resizes smoothly to its calendar content and stays within the
viewport height. The surface clips overflow; only the calendar content area
scrolls when needed, keeping the toolbar visible. That scroll area reserves a
stable gutter to prevent width shifts. Navigation hit targets stay inside the
surface without introducing horizontal scrolling.
The docked calendar anchors below the whole field, including its supporting
or error text, and can flip above the field when there is insufficient room below.
The docked surface is a manual popover that closes on outside pointer presses,
outside focus, and Escape. Clicking the field keeps it open rather than
light-dismissing and replaying the reveal, and the calendar button toggles it.

The mode switches and clock hour/minute selectors use
[tooltips](tooltips.md) as their accessible labels. Calendar arrows and period
buttons have named controls with tooltips describing their grid shortcuts.
In the docked picker, Escape dismisses an open hint before closing the calendar.

### Date fields in forms

`DateField`, `DockedDatePicker` and `ResponsiveDatePicker` are controlled:
`value` and `onValueChange` use `YYYY-MM-DD | null`. They also accept
`required`, `error`, `onFocus`, `onBlur` and a visible-input `ref`; `onBlur`
runs after blur commits the typed date. Blur or Enter commits a valid typed
date without blocking implicit form submission. The modal field opens its
calendar with the calendar button, leaving the input free for typing.

Invalid typed dates, bounds and unavailable dates set native validity on the
visible input, so `reportValidity()` can surface a draft that has no value yet.
See [Native forms](native-forms.md#draft-validity).

## Imprecise dates

`ImpreciseDatePicker` from
`#/shared/components/date-time-pickers/imprecise-date-picker` accepts
`precision="month"`, `"quarter"` or `"year"`. Month and quarter precision show
an autocomplete followed by a year field; year precision shows only the year.
Beside a month or quarter, the year field fits four digits. With year precision,
it fills the picker instead. Validation messages span the group below the
fields and wrap without increasing the picker's width. The surrounding `label`
names the accessible group.

Each field has supporting text: the month or quarter choices and the four-digit
year format. These hints are associated with their inputs for assistive
technology. Year validation feedback replaces its format hint.
An optional decorative `leadingIcon` appears on the month/quarter autocomplete,
or on the year field when year precision is used.

```tsx
const [arrival, setArrival] = useState<string | null>(null);

<ImpreciseDatePicker
  label="Estimated arrival"
  precision="quarter"
  value={arrival}
  onValueChange={setArrival}
/>;
```

The value and optional callback use a valid `YYYY-MM-DD` string, or `null`
while incomplete. Unknown parts use the first day of the period: March 2026 is
`2026-03-01`, Q2 2024 is `2024-04-01`, and year 2024 is `2024-01-01`.
Store the precision alongside the date; the string alone cannot distinguish
these meanings. No timezone or timestamp conversion is involved.

Catalogue launch dates, keyset and vendor listing ETAs, keyset ship dates, and
vendor listing ship dates use day, month, quarter, or year precision. The
database requires dates to be normalised to the start of their period, including
writes that do not use the picker. Optional dates and their precision must
either both be present or both be null.

Years must contain four digits, from `0001` to `9999`. Invalid years return
`null` and show feedback after blur. Partial entries remain editable when the
parent echoes `null`; changing the controlled value or precision replaces the
draft. To explicitly reset an already-null draft, remount with a new React key.
Invalid non-null date props throw rather than silently displaying an empty date.

### Validation

`required` marks an empty picker invalid, and entering only one part of an
optional month/quarter date is invalid too. Both set native validity on the
visible inputs, and an `invalid` event focuses the missing or invalid field and
shows its feedback. See [Native forms](native-forms.md#draft-validity).

`ref` receives the first visible input: the month or quarter field, or the year
field at year precision. `disabled` and disabled ancestor fieldsets prevent
editing and validation. `error` and `className` remain available.

## Precision date picker

`PrecisionDatePicker` from
`#/shared/components/date-time-pickers/precision-date-picker` combines the
shared button group with `ResponsiveDatePicker` for `"day"` and
`ImpreciseDatePicker` for `"month"`, `"quarter"` and `"year"`.
One visible legend labels the whole control above its precision buttons and
date fields. The day field fills the control's width. Each precision keeps its
own field label (Day, Month, Quarter or Year) and format hint, so switching
precision preserves the field spacing.
Precision buttons stay on one row without shrinking. In narrow containers,
their visible labels become D/M/Q/Y; their accessible names remain
Day/Month/Quarter/Year.

`leadingIcon` is forwarded to the active picker, so the same decorative icon
follows precision changes.

```tsx
const [arrival, setArrival] = useState<IsoDate | null>("2026-04-01");
const [precision, setPrecision] = useState<DatePrecision>("quarter");

<PrecisionDatePicker
  label="Estimated arrival"
  value={arrival}
  onValueChange={setArrival}
  precision={precision}
  onPrecisionChange={setPrecision}
  required
/>;
```

Validation belongs to the active picker, and `ref` follows its first visible
input as precision changes. Precision buttons never submit.

Changing precision normalises the current date to the first day of its new
period. For example, 18 March 2026 becomes 1 March at month precision, then
1 January at quarter precision. Switching back to a finer precision keeps
that normalised date; discarded detail is not recovered. Date props are also normalised for display, without emitting callbacks on
render. Partial drafts are discarded when precision changes.

A precision action calls `onPrecisionChange`, plus `onValueChange` if
normalisation changes the underlying value; accept both to retain the requested
change. Re-selecting the active precision does nothing.

## Time picker variants

Import `TimeField` and `TimePicker` from
`#/shared/components/date-time-pickers/time-picker`:

```tsx
import { useState } from "react";

import { TimeField } from "#/shared/components/date-time-pickers/time-picker";
import type { TimeValue } from "#/shared/components/date-time-pickers/time-picker";

function StartTime() {
  const [time, setTime] = useState<TimeValue | null>("14:30");

  return <TimeField label="Start time" value={time} onValueChange={setTime} />;
}
```

`TimePicker` implements the MD3 Expressive time picker, which Compose calls
the vibrant variant; the scroll time picker is not implemented. It supports
horizontal (default) and vertical layouts and both 24-hour and 12-hour clock
displays. Below 600px the horizontal layout falls back to the vertical
arrangement, so most callers can keep the default.
Its value is always `HH:mm`, even when the display uses AM/PM. The default is
the en-GB 24-hour cycle.

The vibrant design has no headline. The dialog uses `surface-container`, with
the clock/keyboard mode toggle at the start of the actions row. Hour and minute
selectors are 100×120px (132px wide in the 24-hour vertical layout) on
`surface-container-lowest`, with a 2px `primary` border when selected. AM/PM is a
pair of toggle buttons whose corners morph to 12px when selected or pressed. The
clock face springs the hand along the shortest path and cross-fades between
hours and minutes. Labels under the handle turn `on-primary` through a clipped
copy of the face that turns with the hand and counter-rotates by the same
angle. Switching between dial and text mode keeps the dial mounted (inert in
text mode) inside a grid track that collapses with the default spatial spring,
so the dialog resizes smoothly while the dial fades; the hour input then takes
focus. Text mode uses the same 100×120px fields and shows supporting text only
for an invalid hour or minute. Exact sizes come from the vibrant Compose
implementation, as referenced by Kyra Labs, because the MD3 specs page renders
its tables client-side.

The clock face supports pointer selection, dragging, and keyboard-operated
hour/minute controls. Arrow-key stepping moves focus with the selected value.
Non-primary pointer presses are ignored, and cancelling a pointer gesture does
not activate the pressed label or advance from hours to minutes. Text mode
validates the entered hour and minute before saving and returns focus to the
invalid field.

Picker surfaces reset density to `medium`, following MD3 guidance against
densifying focused tasks; `DateField`, `TimeField`, and the docked field follow
the surrounding density. See [Component density](density.md#where-density-applies).

`TimeField` is controlled with `value` and `onValueChange` using
`HH:mm | null`, in 24-hour time whatever the display cycle. It accepts
`required`, `error` and a visible-input `ref`, and `required` sets native
validity like the date fields. Both field components accept
native disabled state and labels. These pickers do not persist values.
Calendar and clock buttons use the shared Material press ripple, with a static
pressed state when reduced motion is enabled.

## Stories and tests

Stories cover modal calendar and input modes, modal year-then-month selection,
docked selection, the responsive picker, range scrolling and cross-year
selection, vertical and horizontal clock layouts, 12-hour display, and time
input, including invalid input feedback. Run the picker browser tests with:

```sh
vp test --project=browser src/shared/components/date-time-pickers/date-picker/index.browser.test.tsx src/shared/components/date-time-pickers/time-picker/index.browser.test.tsx
```
