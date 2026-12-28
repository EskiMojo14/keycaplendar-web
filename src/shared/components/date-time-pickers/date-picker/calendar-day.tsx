import { fromDate, toCalendarDate } from "@internationalized/date";
import type { CalendarDate } from "@internationalized/date";
import { useRef } from "react";
import { useCalendarCell } from "react-aria/useCalendar";
import type { CalendarState } from "react-stately/useCalendarState";

import { PickerButton } from "#/shared/components/date-time-pickers/picker-button";
import { WillEmphasize } from "#/shared/components/will-emphasize";

import { formatFullDate, pickerLocale } from "./lib";

interface CalendarDayProps {
  date: CalendarDate;
  state: CalendarState;
  today: boolean;
  selected: boolean;
  skipUnavailable?: boolean;
  cellClassName: string;
  dayClassName: string;
}

export function CalendarDay({
  date,
  state,
  today,
  selected,
  skipUnavailable = false,
  cellClassName,
  dayClassName,
}: CalendarDayProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const { cellProps, buttonProps, isDisabled, isUnavailable, formattedDate } = useCalendarCell(
    { date },
    state,
    ref,
  );
  // React Aria labels days through the local time zone, which can skip a calendar day.
  const localDate = toCalendarDate(fromDate(date.toDate(state.timeZone), state.timeZone));
  const shifted = localDate.compare(date) !== 0;
  const label =
    shifted && buttonProps["aria-label"]
      ? buttonProps["aria-label"].replace(formatFullDate(localDate), formatFullDate(date))
      : buttonProps["aria-label"];

  return (
    <td {...cellProps} className={cellClassName} aria-selected={selected}>
      <PickerButton
        {...buttonProps}
        ref={ref}
        className={dayClassName}
        aria-label={label}
        aria-current={today ? "date" : undefined}
        disabled={isDisabled || (skipUnavailable && isUnavailable)}
      >
        <WillEmphasize>
          {shifted ? date.day.toLocaleString(pickerLocale) : formattedDate}
        </WillEmphasize>
      </PickerButton>
    </td>
  );
}
