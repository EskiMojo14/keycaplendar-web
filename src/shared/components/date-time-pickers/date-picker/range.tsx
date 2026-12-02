import { addMonths, isAfter, isBefore, isSameDay, startOfMonth } from "date-fns";
import { useMemo, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { PickerButton } from "#/shared/components/date-time-pickers/picker-button";
import { Dialog } from "#/shared/components/dialog";
import { MdSymbol } from "#/shared/components/symbol";
import { TextField } from "#/shared/components/text-field";

import * as copy from "./copy";
import {
  dateInputFormat,
  formatFullDate,
  formatInputDate,
  formatMonthYear,
  formatRangeHeadline,
  getDateBounds,
  getMonthWeeks,
  getWeekdayLabels,
  isDateUnavailable,
  parseInputDate,
  parseIsoDate,
  toIsoDate,
} from "./lib";
import type { DateConstraints, IsoDate } from "./lib";
import { transitionDatePickerMode } from "./transition";

const bem = BEMHelper("date-range-picker");

export interface DateRangeValue {
  start: IsoDate | null;
  end: IsoDate | null;
}

export interface DateRangePickerProps {
  open: boolean;
  value: DateRangeValue;
  onOpenChange: (open: boolean) => void;
  onValueChange: (value: DateRangeValue) => void;
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (date: IsoDate) => boolean;
}

function getToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return today;
}

function getCalendarAnchor(today: Date, bounds: DateConstraints["bounds"]) {
  if (isBefore(today, bounds.min)) return bounds.min;
  if (!isAfter(today, bounds.max)) return today;

  const lastYearStart = addMonths(bounds.max, -11);
  return isAfter(lastYearStart, bounds.min) ? lastYearStart : bounds.min;
}

export function DateRangePicker({ open, ...props }: DateRangePickerProps) {
  return (
    <Dialog
      open={open}
      variant="standard"
      density="medium"
      className="date-range-dialog"
      aria-label={copy.rangeTitle}
      onClose={() => props.onOpenChange(false)}
    >
      {open && <DateRangePickerContent {...props} />}
    </Dialog>
  );
}

type DateRangePickerContentProps = Pick<
  DateRangePickerProps,
  "value" | "onOpenChange" | "onValueChange" | "min" | "max" | "isDateDisabled"
>;

function DateRangePickerContent({
  value,
  onOpenChange,
  onValueChange,
  min,
  max,
  isDateDisabled,
}: DateRangePickerContentProps) {
  const [draft, setDraft] = useState(value);
  const [mode, setMode] = useState<"calendar" | "input">("calendar");
  const rootRef = useRef<HTMLDivElement>(null);
  const [startText, setStartText] = useState(() => {
    const date = parseIsoDate(value.start);

    return date ? formatInputDate(date) : "";
  });
  const [endText, setEndText] = useState(() => {
    const date = parseIsoDate(value.end);

    return date ? formatInputDate(date) : "";
  });
  const [error, setError] = useState<string>();
  const [today] = useState(getToday);
  const bounds = useMemo(() => getDateBounds(min, max), [max, min]);
  const constraints = useMemo<DateConstraints>(
    () => ({ bounds, isDateDisabled }),
    [bounds, isDateDisabled],
  );
  const startDate = parseIsoDate(draft.start);
  const endDate = parseIsoDate(draft.end);
  const activeDate = startDate ?? getCalendarAnchor(today, bounds);
  const firstMonth = startOfMonth(activeDate);
  const months = Array.from({ length: 12 }, (_, index) => addMonths(firstMonth, index));
  const weekdays = useMemo(() => getWeekdayLabels(), []);
  const headline =
    startDate && endDate
      ? `${formatRangeHeadline(startDate)} – ${formatRangeHeadline(endDate)}`
      : startDate
        ? formatRangeHeadline(startDate)
        : copy.rangeTitle;

  const updateDraft = (next: DateRangeValue) => {
    setDraft(next);
    const nextStartDate = parseIsoDate(next.start);
    const nextEndDate = parseIsoDate(next.end);
    setStartText(nextStartDate ? formatInputDate(nextStartDate) : "");
    setEndText(nextEndDate ? formatInputDate(nextEndDate) : "");
    setError(undefined);
  };
  const chooseDate = (date: Date) => {
    const isoDate = toIsoDate(date);

    if (!startDate || endDate) {
      updateDraft({ start: isoDate, end: null });
      return;
    }

    if (isBefore(date, startDate)) {
      updateDraft({ start: isoDate, end: null });
      return;
    }

    updateDraft({ start: draft.start, end: isoDate });
  };
  const updateFromInputs = () => {
    const startResult = parseInputDate(startText, constraints);
    const endResult = parseInputDate(endText, constraints);

    if (startResult.status !== "valid" || endResult.status !== "valid") {
      setError(
        startResult.status === "invalid"
          ? startResult.message
          : endResult.status === "invalid"
            ? endResult.message
            : copy.rangeRequired,
      );
      return null;
    }

    if (isAfter(startResult.date, endResult.date)) {
      setError(copy.rangeRequired);
      return null;
    }

    setDraft({ start: toIsoDate(startResult.date), end: toIsoDate(endResult.date) });
    setError(undefined);
    return { start: toIsoDate(startResult.date), end: toIsoDate(endResult.date) };
  };
  const syncInputs = () => {
    const startResult = parseInputDate(startText, constraints);
    const endResult = parseInputDate(endText, constraints);
    const invalid = [startResult, endResult].find((result) => result.status === "invalid");

    if (invalid?.status === "invalid") {
      setError(invalid.message);
      return false;
    }

    const start = startResult.status === "valid" ? startResult.date : null;
    const end = endResult.status === "valid" ? endResult.date : null;
    if ((!start && end) || (start && end && isAfter(start, end))) {
      setError(copy.rangeRequired);
      return false;
    }

    updateDraft({ start: start && toIsoDate(start), end: end && toIsoDate(end) });
    return true;
  };
  const toggleMode = () => {
    if (mode === "input" && !syncInputs()) return;
    transitionDatePickerMode(rootRef.current, () =>
      setMode((current) => (current === "calendar" ? "input" : "calendar")),
    );
  };
  const save = () => {
    const nextRange = updateFromInputs();
    if (!nextRange) return;

    onValueChange(nextRange);
    onOpenChange(false);
  };

  return (
    <div {...bem({ modifiers: mode === "input" ? ["input"] : [] })} ref={rootRef}>
      <header {...bem({ element: "header" })}>
        {mode === "calendar" && (
          <IconButton
            {...bem({ element: "close" })}
            color="standard"
            size="small"
            icon={<MdSymbol size={24}>close</MdSymbol>}
            aria-label={copy.cancel}
            onClick={() => onOpenChange(false)}
          />
        )}
        <div {...bem({ element: "heading" })}>
          <div {...bem({ element: "title" })}>
            {mode === "input" ? copy.rangeInputTitle : copy.rangeTitle}
          </div>
          <div {...bem({ element: "headline" })}>{headline}</div>
        </div>
        <IconButton
          {...bem({ element: "toggle" })}
          color="standard"
          size="small"
          icon={<MdSymbol size={24}>{mode === "input" ? "calendar_month" : "edit"}</MdSymbol>}
          aria-label={mode === "input" ? copy.calendar : copy.textInput}
          onClick={toggleMode}
        />
        {mode === "calendar" && (
          <Button {...bem({ element: "save" })} color="text" onClick={save}>
            {copy.save}
          </Button>
        )}
      </header>
      {mode === "calendar" && error && (
        <p {...bem({ element: "calendar-error" })} role="alert">
          {error}
        </p>
      )}
      {mode === "input" ? (
        <>
          <div {...bem({ element: "input" })}>
            <TextField
              label={copy.startDate}
              value={startText}
              autoComplete="off"
              inputMode="numeric"
              placeholder={dateInputFormat.placeholder}
              supportingText={copy.dateFormat}
              onChange={(event) => {
                setStartText(event.currentTarget.value);
                setError(undefined);
              }}
            />
            <TextField
              label={copy.endDate}
              value={endText}
              autoComplete="off"
              inputMode="numeric"
              placeholder={dateInputFormat.placeholder}
              supportingText={error ?? copy.dateFormat}
              error={error}
              onChange={(event) => {
                setEndText(event.currentTarget.value);
                setError(undefined);
              }}
            />
          </div>
          <footer {...bem({ element: "actions" })}>
            <Button color="text" onClick={() => onOpenChange(false)}>
              {copy.cancel}
            </Button>
            <Button color="text" onClick={save}>
              {copy.ok}
            </Button>
          </footer>
        </>
      ) : (
        <div {...bem({ element: "months" })} aria-label={copy.calendar}>
          {months.map((month) => {
            const weeks = getMonthWeeks(month);
            const monthLabel = formatMonthYear(month);

            return (
              <section {...bem({ element: "month" })} key={toIsoDate(month)}>
                <h2 {...bem({ element: "month-title" })}>{monthLabel}</h2>
                <table {...bem({ element: "table" })} aria-label={monthLabel}>
                  <thead>
                    <tr {...bem({ element: "weekdays" })}>
                      {weekdays.map(({ narrow, long }, index) => (
                        <th
                          {...bem({ element: "weekday" })}
                          key={`${long}-${index}`}
                          scope="col"
                          aria-label={long}
                        >
                          {narrow}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {weeks.map((week, weekIndex) => (
                      <tr
                        {...bem({ element: "week" })}
                        key={`${toIsoDate(week[0] ?? month)}-${weekIndex}`}
                      >
                        {week.map((date) => {
                          const isoDate = toIsoDate(date);
                          const selectedStart = startDate ? isSameDay(date, startDate) : false;
                          const selectedEnd = endDate ? isSameDay(date, endDate) : false;
                          const inRange =
                            startDate &&
                            endDate &&
                            (isSameDay(date, startDate) ||
                              isSameDay(date, endDate) ||
                              (isAfter(date, startDate) && isBefore(date, endDate)));
                          const disabled = isDateUnavailable(date, constraints);

                          return (
                            <td
                              {...bem({
                                element: "cell",
                                modifiers: [
                                  ...(date.getMonth() !== month.getMonth()
                                    ? ["outside-month"]
                                    : []),
                                  ...(inRange ? ["in-range"] : []),
                                  ...(selectedStart ? ["range-start"] : []),
                                  ...(selectedEnd ? ["range-end"] : []),
                                ],
                              })}
                              key={isoDate}
                            >
                              <PickerButton
                                {...bem({ element: "day" })}
                                type="button"
                                aria-label={formatFullDate(date)}
                                aria-current={isSameDay(date, today) ? "date" : undefined}
                                aria-pressed={selectedStart || selectedEnd}
                                disabled={disabled}
                                onClick={() => chooseDate(date)}
                              >
                                {date.getDate()}
                              </PickerButton>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
