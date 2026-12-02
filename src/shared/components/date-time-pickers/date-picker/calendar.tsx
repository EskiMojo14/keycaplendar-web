import {
  addDays,
  addMonths,
  addYears,
  differenceInCalendarDays,
  endOfMonth,
  getDaysInMonth,
  isSameDay,
  isSameMonth,
  lastDayOfMonth,
  lastDayOfYear,
  startOfMonth,
  startOfYear,
} from "date-fns";
import { useCallback, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { PickerButton } from "#/shared/components/date-time-pickers/picker-button";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./copy";
import {
  formatFullDate,
  getDateBounds,
  getNavigationTarget,
  getMonthWeeks,
  getWeekdayLabels,
  getMonthNames,
  isDateUnavailable,
  formatMonthYear,
  formatYear,
  clampDate,
  parseIsoDate,
  toIsoDate,
} from "./lib";
import type { DateConstraints, IsoDate } from "./lib";
import { transitionDatePickerElement } from "./transition";

const bem = BEMHelper("date-picker-calendar");

export interface DateCalendarProps {
  value: IsoDate | null;
  onValueChange: (value: IsoDate) => void;
  initialDate?: IsoDate;
  min?: IsoDate;
  max?: IsoDate;
  isDateDisabled?: (date: IsoDate) => boolean;
  variant?: "modal" | "docked";
  className?: string;
}

function getToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return today;
}

function findNearestAvailableDate(date: Date, constraints: DateConstraints) {
  const boundedDate = clampDate(date, constraints.bounds);
  const { min, max } = constraints.bounds;
  const maxDistance = Math.max(
    differenceInCalendarDays(boundedDate, min),
    differenceInCalendarDays(max, boundedDate),
  );

  for (let distance = 0; distance <= maxDistance; distance++) {
    const before = addDays(boundedDate, -distance);
    if (before >= min && !isDateUnavailable(before, constraints)) return before;

    if (distance === 0) continue;

    const after = addDays(boundedDate, distance);
    if (after <= max && !isDateUnavailable(after, constraints)) return after;
  }

  return null;
}

function findAvailableDateInDirection(date: Date, direction: -1 | 1, constraints: DateConstraints) {
  const { min, max } = constraints.bounds;

  for (
    let candidate = date;
    candidate >= min && candidate <= max;
    candidate = addDays(candidate, direction)
  ) {
    if (!isDateUnavailable(candidate, constraints)) return candidate;
  }

  return null;
}

function getActiveDate(date: Date, constraints: DateConstraints) {
  return findNearestAvailableDate(date, constraints) ?? clampDate(date, constraints.bounds);
}

type CalendarPeriod = "month" | "year";

function findAvailablePeriodDate(
  target: Date,
  period: CalendarPeriod,
  step: -1 | 1,
  constraints: DateConstraints,
) {
  const { min, max } = constraints.bounds;
  const periodStart = period === "month" ? startOfMonth(target) : startOfYear(target);
  const periodEnd = period === "month" ? lastDayOfMonth(target) : lastDayOfYear(target);
  if (periodEnd < min || periodStart > max) return null;

  const periodBounds = {
    min: periodStart < min ? min : periodStart,
    max: periodEnd > max ? max : periodEnd,
  };
  const inPeriod = findNearestAvailableDate(target, { ...constraints, bounds: periodBounds });
  if (inPeriod) return inPeriod;

  // Only an empty period can be skipped, and only in the direction of travel.
  const edge = step === 1 ? periodBounds.max : periodBounds.min;
  for (let date = addDays(edge, step); date >= min && date <= max; date = addDays(date, step)) {
    if (!isDateUnavailable(date, constraints)) return date;
  }

  return null;
}

function centerSelectedYear(years: HTMLFieldSetElement | null, variant: "modal" | "docked") {
  const selectedYear = years?.querySelector<HTMLElement>('[aria-pressed="true"]');
  const scrollContainer = variant === "modal" ? years : years?.parentElement;
  if (!years || !scrollContainer || !selectedYear) return;

  const scrollContainerRect = scrollContainer.getBoundingClientRect();
  const selectedRect = selectedYear.getBoundingClientRect();
  const selectedTop = selectedRect.top - scrollContainerRect.top + scrollContainer.scrollTop;
  scrollContainer.scrollTop =
    selectedTop - (scrollContainer.clientHeight - selectedRect.height) / 2;
}

export function DateCalendar({
  value,
  onValueChange,
  initialDate,
  min,
  max,
  isDateDisabled,
  variant = "modal",
  className,
}: DateCalendarProps) {
  const bounds = useMemo(() => getDateBounds(min, max), [max, min]);
  const constraints = useMemo<DateConstraints>(
    () => ({ bounds, isDateDisabled }),
    [bounds, isDateDisabled],
  );
  const parsedValue = parseIsoDate(value);
  const parsedInitialDate = parseIsoDate(initialDate);
  const [activeDate, setActiveDate] = useState(() =>
    getActiveDate(parsedValue ?? parsedInitialDate ?? getToday(), constraints),
  );
  const [previousValue, setPreviousValue] = useState(value);
  const valueChanged = previousValue !== value;
  if (valueChanged) {
    setPreviousValue(value);
    if (parsedValue) setActiveDate(getActiveDate(parsedValue, constraints));
  }
  if ((!valueChanged || !parsedValue) && isDateUnavailable(activeDate, constraints)) {
    const nextActiveDate = findNearestAvailableDate(activeDate, constraints);
    if (nextActiveDate) setActiveDate(nextActiveDate);
  }
  const [view, setView] = useState<"days" | "months" | "years">("days");
  const dayRefs = useRef(new Map<IsoDate, HTMLButtonElement>());
  const monthsRef = useRef<HTMLFieldSetElement>(null);
  const calendarRef = useRef<HTMLElement>(null);
  const setYearsRef = useCallback(
    (years: HTMLFieldSetElement | null) => centerSelectedYear(years, variant),
    [variant],
  );
  const weekdays = useMemo(() => getWeekdayLabels(), []);
  const weeks = useMemo(() => getMonthWeeks(activeDate), [activeDate]);
  const firstYear = bounds.min.getFullYear();
  const lastYear = bounds.max.getFullYear();
  const today = getToday();
  const monthNames = useMemo(() => getMonthNames(), []);

  const isDisabled = (date: Date) => isDateUnavailable(date, constraints);
  const moveFocus = (target: Date, direction: -1 | 1) => {
    const availableDate = findAvailableDateInDirection(target, direction, constraints);
    if (!availableDate) return false;

    const update = () => {
      setActiveDate(availableDate);
      if (view !== "days") setView("days");
      requestAnimationFrame(() => dayRefs.current.get(toIsoDate(availableDate))?.focus());
    };

    if (!isSameMonth(availableDate, activeDate)) {
      const transitionDirection = availableDate < activeDate ? "previous" : "next";
      transitionDatePickerElement(calendarRef.current, update, transitionDirection);
    } else {
      update();
    }

    return true;
  };
  const handleDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>, date: Date) => {
    if (event.key === "Escape" && view !== "days") {
      event.preventDefault();
      setView("days");
      dayRefs.current.get(toIsoDate(date))?.focus();
      return;
    }

    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const target = getNavigationTarget(date, {
      key: event.key,
      shiftKey: event.shiftKey,
      rtl,
    });

    if (!target) return;
    const direction = event.key === "Home" ? 1 : event.key === "End" ? -1 : target < date ? -1 : 1;
    if (!moveFocus(target, direction)) return;
    event.preventDefault();
  };
  const movePeriod = (period: CalendarPeriod, step: -1 | 1) => {
    const target = period === "month" ? addMonths(activeDate, step) : addYears(activeDate, step);
    const availableDate = findAvailablePeriodDate(target, period, step, constraints);
    if (!availableDate) return;

    const direction = step === 1 ? "next" : "previous";
    transitionDatePickerElement(calendarRef.current, () => setActiveDate(availableDate), direction);
  };
  const chooseMonth = (month: number) => {
    const monthStart = new Date(activeDate.getFullYear(), month, 1);
    if (endOfMonth(monthStart) < bounds.min || monthStart > bounds.max) return;
    const day = Math.min(activeDate.getDate(), getDaysInMonth(monthStart));
    const target = new Date(activeDate.getFullYear(), month, day);
    const boundedTarget = getActiveDate(target, constraints);
    transitionDatePickerElement(calendarRef.current, () => {
      setActiveDate(boundedTarget);
      setView("days");
      requestAnimationFrame(() => dayRefs.current.get(toIsoDate(boundedTarget))?.focus());
    });
  };
  const chooseYear = (year: number) => {
    const monthStart = new Date(year, activeDate.getMonth(), 1);
    const day = Math.min(activeDate.getDate(), getDaysInMonth(monthStart));
    const target = new Date(year, activeDate.getMonth(), day);
    target.setHours(0, 0, 0, 0);
    const boundedTarget = getActiveDate(target, constraints);

    // The modal's combined period button asks for a year, then a month.
    if (variant === "modal") {
      transitionDatePickerElement(calendarRef.current, () => {
        setActiveDate(boundedTarget);
        setView("months");
        requestAnimationFrame(() =>
          monthsRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus(),
        );
      });
      return;
    }

    transitionDatePickerElement(calendarRef.current, () => {
      setActiveDate(boundedTarget);
      setView("days");
      requestAnimationFrame(() => dayRefs.current.get(toIsoDate(boundedTarget))?.focus());
    });
  };
  const selectDate = (date: Date, isoDate: IsoDate) => {
    const update = () => {
      setActiveDate(date);
      onValueChange(isoDate);
    };

    if (!isSameMonth(date, activeDate)) {
      const direction = date < activeDate ? "previous" : "next";
      transitionDatePickerElement(calendarRef.current, update, direction);
      return;
    }

    update();
  };
  const yearOptions: Array<number> = [];

  for (let year = firstYear; year <= lastYear; year++) {
    yearOptions.push(year);
  }

  return (
    <section
      {...bem({
        modifiers: [variant],
        extra: className,
      })}
      aria-label={copy.calendar}
    >
      <header {...bem({ element: "header" })}>
        {variant === "docked" ? (
          <div {...bem({ element: "navigation", modifiers: ["docked"] })}>
            <div {...bem({ element: "navigation-group" })}>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_left</MdSymbol>}
                tooltip={copy.previousMonth}
                tooltipAsLabel
                disabled={endOfMonth(addMonths(activeDate, -1)) < bounds.min}
                onClick={() => movePeriod("month", -1)}
              />
              <PickerButton
                {...bem({ element: "period-button" })}
                type="button"
                aria-label={copy.chooseMonth}
                aria-expanded={view === "months"}
                onClick={() =>
                  transitionDatePickerElement(calendarRef.current, () =>
                    setView((current) => (current === "months" ? "days" : "months")),
                  )
                }
              >
                {monthNames[activeDate.getMonth()]}
                <MdSymbol size={18} aria-hidden="true">
                  expand_more
                </MdSymbol>
              </PickerButton>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_right</MdSymbol>}
                tooltip={copy.nextMonth}
                tooltipAsLabel
                disabled={startOfMonth(addMonths(activeDate, 1)) > bounds.max}
                onClick={() => movePeriod("month", 1)}
              />
            </div>
            <div {...bem({ element: "navigation-group" })}>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_left</MdSymbol>}
                tooltip={copy.previousYear}
                tooltipAsLabel
                disabled={activeDate.getFullYear() <= firstYear}
                onClick={() => movePeriod("year", -1)}
              />
              <PickerButton
                {...bem({ element: "period-button" })}
                type="button"
                aria-label={copy.chooseYear}
                aria-expanded={view === "years"}
                onClick={() =>
                  transitionDatePickerElement(calendarRef.current, () =>
                    setView((current) => (current === "years" ? "days" : "years")),
                  )
                }
              >
                {formatYear(activeDate.getFullYear())}
                <MdSymbol size={18} aria-hidden="true">
                  expand_more
                </MdSymbol>
              </PickerButton>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_right</MdSymbol>}
                tooltip={copy.nextYear}
                tooltipAsLabel
                disabled={activeDate.getFullYear() >= lastYear}
                onClick={() => movePeriod("year", 1)}
              />
            </div>
          </div>
        ) : (
          <>
            <div {...bem({ element: "period" })}>
              <PickerButton
                {...bem({ element: "period-button" })}
                type="button"
                aria-label={copy.chooseMonthAndYear}
                aria-expanded={view !== "days"}
                onClick={() =>
                  transitionDatePickerElement(calendarRef.current, () =>
                    setView((current) => (current === "days" ? "years" : "days")),
                  )
                }
              >
                {formatMonthYear(activeDate)}
                <MdSymbol size={18} aria-hidden="true">
                  expand_more
                </MdSymbol>
              </PickerButton>
            </div>
            <div {...bem({ element: "navigation" })}>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_left</MdSymbol>}
                tooltip={copy.previousMonth}
                tooltipAsLabel
                disabled={endOfMonth(addMonths(activeDate, -1)) < bounds.min}
                onClick={() => movePeriod("month", -1)}
              />
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_right</MdSymbol>}
                tooltip={copy.nextMonth}
                tooltipAsLabel
                disabled={startOfMonth(addMonths(activeDate, 1)) > bounds.max}
                onClick={() => movePeriod("month", 1)}
              />
            </div>
          </>
        )}
      </header>
      <div
        {...bem({ element: "content", extra: "date-picker-transition-scope" })}
        ref={(element) => {
          calendarRef.current = element;
        }}
      >
        {view === "months" ? (
          <fieldset {...bem({ element: "months" })} ref={monthsRef}>
            <legend {...bem({ element: "visually-hidden" })}>{copy.chooseMonth}</legend>
            {monthNames.map((name, month) => {
              const monthStart = new Date(activeDate.getFullYear(), month, 1);
              const selected = month === activeDate.getMonth();
              const disabled = endOfMonth(monthStart) < bounds.min || monthStart > bounds.max;

              return (
                <PickerButton
                  {...bem({
                    element: "month",
                    modifiers: [selected ? "selected" : ""],
                  })}
                  key={name}
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => chooseMonth(month)}
                >
                  {name}
                </PickerButton>
              );
            })}
          </fieldset>
        ) : view === "days" ? (
          <div {...bem({ element: "grid" })}>
            <table {...bem({ element: "table" })} aria-label={formatMonthYear(activeDate)}>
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
                    key={`${toIsoDate(week[0] ?? activeDate)}-${weekIndex}`}
                  >
                    {week.map((date) => {
                      const isoDate = toIsoDate(date);
                      const outsideMonth = !isSameMonth(date, activeDate);
                      const selected = parsedValue ? isSameDay(date, parsedValue) : false;
                      const isToday = isSameDay(date, today);
                      const disabled = isDisabled(date);
                      return (
                        <td
                          {...bem({
                            element: "cell",
                            modifiers: [
                              ...(outsideMonth ? ["outside-month"] : []),
                              ...(selected ? ["selected"] : []),
                              ...(isToday ? ["today"] : []),
                              ...(disabled ? ["disabled"] : []),
                            ],
                          })}
                          key={isoDate}
                        >
                          <PickerButton
                            {...bem({ element: "day" })}
                            ref={(element) => {
                              if (element) dayRefs.current.set(isoDate, element);
                              else dayRefs.current.delete(isoDate);
                            }}
                            type="button"
                            tabIndex={isSameDay(date, activeDate) && !disabled ? 0 : -1}
                            aria-label={formatFullDate(date)}
                            aria-current={isToday ? "date" : undefined}
                            aria-pressed={selected}
                            disabled={disabled}
                            onClick={() => selectDate(date, isoDate)}
                            onKeyDown={(event) => handleDayKeyDown(event, date)}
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
          </div>
        ) : (
          <fieldset {...bem({ element: "years" })} ref={setYearsRef}>
            <legend {...bem({ element: "visually-hidden" })}>{copy.chooseYear}</legend>
            {yearOptions.map((year) => {
              const selected = activeDate.getFullYear() === year;
              const currentYear = today.getFullYear() === year;

              return (
                <PickerButton
                  {...bem({
                    element: "year",
                    modifiers: [
                      ...(selected ? ["selected"] : []),
                      ...(currentYear ? ["current"] : []),
                    ],
                  })}
                  key={year}
                  type="button"
                  aria-pressed={selected}
                  aria-current={currentYear ? "date" : undefined}
                  onClick={() => chooseYear(year)}
                >
                  {formatYear(year)}
                </PickerButton>
              );
            })}
          </fieldset>
        )}
      </div>
    </section>
  );
}
