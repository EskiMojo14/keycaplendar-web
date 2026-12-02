# Date and time pickers

The shared date pickers follow Material Design 3 layouts and use en-GB
formatting. Their values remain timezone-independent strings:

- Dates use `YYYY-MM-DD`.
- Date ranges use `{ start, end }`, with each endpoint a `YYYY-MM-DD` value or
  `null` while the range is incomplete.

The components parse calendar dates as local calendar values. They do not
convert dates through UTC, so selecting a date does not shift it when the
browser's timezone changes.

## Date picker variants

Import from `#/shared/components/date-time-pickers/date-picker`:

- `DateField` opens a modal calendar and text input.
- `ModalDatePicker` provides the controlled modal picker. Its combined month
  and year button asks for a year, then a month.
- `DockedDatePicker` provides an editable en-GB date field with an anchored
  calendar popover.
- `ResponsiveDatePicker` accepts the same props as `DateField` and
  `DockedDatePicker`. It renders the docked picker on laptop and desktop
  windows (the `--laptop` breakpoint, 1240px and wider) and `DateField` on
  smaller windows. Server rendering cannot measure the window, so the server and
  first client render use `DateField`; wider windows switch to the docked
  picker after hydration.
- `DateRangePicker` provides the range dialog with start/end fields and
  scrollable months.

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
selection and typed input. Modal and range pickers keep edits as drafts until
the user confirms; the docked picker commits immediately when a day is chosen.

Typed dates use the fixed `dd/mm/yyyy` en-GB order. The calendar starts weeks on
Monday. The modal supports a calendar view and a text-entry view; the range
dialog lets users select a start date and then an end date. Its scrollable
calendar initially displays twelve months from the selected start date (or the
current month).
The range band shares the selected date's height and joins behind each endpoint
at its center, so the selected date itself defines the rounded end shape.
Calendar month and year navigation slides in the direction of travel, while
switching calendar views or input mode cross-fades. The modal and docked picker
use spring-based entry and exit motion. Reduced-motion preferences remove
spatial transitions, and browsers without scoped View Transitions update
calendar content immediately.
The docked surface resizes smoothly to its calendar content and stays within the
viewport height. The surface clips overflow; only the calendar content area
scrolls when needed, keeping the toolbar visible. That scroll area reserves a
stable gutter to prevent width shifts. Navigation hit targets stay inside the
surface without introducing horizontal scrolling.

Calendar buttons use the shared Material press ripple, with a static
pressed state when reduced motion is enabled.

## Stories and tests

Stories cover modal calendar and input modes, modal year-then-month selection,
docked selection, the responsive picker, and range selection. Run the date
picker browser tests with:

```sh
vp test --project=browser src/shared/components/date-time-pickers/date-picker/index.browser.test.tsx
```
