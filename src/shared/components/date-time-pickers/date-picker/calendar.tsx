import { createCalendar, parseDate } from "@internationalized/date";
import type { CalendarDate, DateValue } from "@internationalized/date";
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
import { I18nProvider } from "react-aria/I18nProvider";
import { useCalendar, useCalendarGrid } from "react-aria/useCalendar";
import BEMHelper from "react-bem-helper";
import { useCalendarState } from "react-stately/useCalendarState";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { PickerButton } from "#/shared/components/date-time-pickers/picker-button";
import { MdSymbol } from "#/shared/components/symbol";
import { withTooltip } from "#/shared/components/tooltip";
import { WillEmphasize } from "#/shared/components/will-emphasize";

import { CalendarDay } from "./calendar-day";
import * as copy from "./copy";
import {
  getDateBounds,
  getWeekdayLabels,
  getMonthNames,
  isDateUnavailable,
  formatMonthYear,
  formatYear,
  clampDate,
  parseIsoDate,
  pickerLocale,
  toIsoDate,
} from "./lib";
import type { DateConstraints, IsoDate } from "./lib";
import { transitionDatePickerElement } from "./transition";

const bem = BEMHelper("date-picker-calendar");
const PeriodButton = withTooltip(PickerButton);

export interface DateCalendarProps {
  value: IsoDate | null;
  onValueChange: (value: IsoDate) => void;
  onConfirm?: (value: IsoDate) => void;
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

export function DateCalendar(props: DateCalendarProps) {
  return (
    <I18nProvider locale={pickerLocale}>
      <DateCalendarContent {...props} />
    </I18nProvider>
  );
}

function DateCalendarContent({
  value,
  onValueChange,
  onConfirm,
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
  const gridRef = useRef<HTMLTableElement>(null);
  const monthsRef = useRef<HTMLFieldSetElement>(null);
  const calendarRef = useRef<HTMLElement>(null);
  const setYearsRef = useCallback(
    (years: HTMLFieldSetElement | null) => centerSelectedYear(years, variant),
    [variant],
  );
  const weekdays = useMemo(() => getWeekdayLabels(), []);
  const firstYear = bounds.min.getFullYear();
  const lastYear = bounds.max.getFullYear();
  const today = getToday();
  const monthNames = useMemo(() => getMonthNames(), []);

  const updateActiveDate = (date: Date) => {
    if (isSameDay(date, activeDate)) return;
    if (isSameMonth(date, activeDate)) {
      setActiveDate(date);
    } else {
      const direction = date < activeDate ? "previous" : "next";
      transitionDatePickerElement(calendarRef.current, () => setActiveDate(date), direction);
    }
  };
  const availability = useCallback(
    (date: DateValue) => isDateDisabled?.(date.toString()) ?? false,
    [isDateDisabled],
  );
  const firstDay = startOfMonth(activeDate);
  const lastDay = lastDayOfMonth(activeDate);
  const focusMonthEdge = (direction: 1 | -1) => {
    const monthBounds = {
      min: firstDay > bounds.min ? firstDay : bounds.min,
      max: lastDay < bounds.max ? lastDay : bounds.max,
    };
    const edge = direction === 1 ? monthBounds.min : monthBounds.max;
    const date = findAvailableDateInDirection(edge, direction, {
      ...constraints,
      bounds: monthBounds,
    });
    if (date) setActiveDate(date);
  };
  const calendarOptions = {
    "aria-label": copy.calendar,
    locale: pickerLocale,
    createCalendar,
    firstDayOfWeek: "mon" as const,
    minValue: parseDate(toIsoDate(bounds.min)),
    maxValue: parseDate(toIsoDate(bounds.max)),
    value: parsedValue && parseDate(toIsoDate(parsedValue)),
    focusedValue: parseDate(toIsoDate(activeDate)),
    isDateUnavailable: availability,
  };
  const calendarState = useCalendarState({
    ...calendarOptions,
    onChange: (date) => onValueChange(date.toString()),
    onFocusChange: (date) => {
      const target = date.toDate(calendarState.timeZone);
      if (isSameDay(target, activeDate)) return;
      const direction = target < activeDate ? -1 : 1;
      const availableDate = findAvailableDateInDirection(target, direction, constraints);
      if (availableDate) updateActiveDate(availableDate);
    },
  });
  const state = {
    ...calendarState,
    // The Material grid keeps its adjacent-month dates actionable.
    isCellDisabled: (date: CalendarDate) => calendarState.isInvalid(date),
    focusSectionStart: () => focusMonthEdge(1),
    focusSectionEnd: () => focusMonthEdge(-1),
  };
  const { calendarProps } = useCalendar(calendarOptions, state);
  const { gridProps } = useCalendarGrid(calendarOptions, state);
  const todayIso = toIsoDate(today);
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
      requestAnimationFrame(() =>
        gridRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(),
      );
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
      requestAnimationFrame(() =>
        gridRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus(),
      );
    });
  };
  const yearOptions: Array<number> = [];

  for (let year = firstYear; year <= lastYear; year++) {
    yearOptions.push(year);
  }

  return (
    <section
      {...calendarProps}
      {...bem({
        modifiers: [variant],
        extra: className,
      })}
    >
      <header {...bem({ element: "header" })}>
        {variant === "docked" ? (
          <div {...bem({ element: "navigation", modifiers: ["docked"] })}>
            <div {...bem({ element: "navigation-group" })}>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_left</MdSymbol>}
                aria-label={copy.navigation.previousMonth}
                tooltip={copy.navigation.previousMonthHint}
                disabled={endOfMonth(addMonths(activeDate, -1)) < bounds.min}
                onClick={() => movePeriod("month", -1)}
              />
              <PeriodButton
                {...bem({ element: "period-button" })}
                type="button"
                aria-label={copy.navigation.chooseMonth}
                aria-keyshortcuts={copy.navigation.monthShortcut}
                tooltip={copy.navigation.shortcutHint(
                  copy.navigation.chooseMonth,
                  copy.navigation.monthShortcut,
                )}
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
              </PeriodButton>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_right</MdSymbol>}
                aria-label={copy.navigation.nextMonth}
                tooltip={copy.navigation.nextMonthHint}
                disabled={startOfMonth(addMonths(activeDate, 1)) > bounds.max}
                onClick={() => movePeriod("month", 1)}
              />
            </div>
            <div {...bem({ element: "navigation-group" })}>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_left</MdSymbol>}
                aria-label={copy.navigation.previousYear}
                tooltip={copy.navigation.previousYearHint}
                disabled={activeDate.getFullYear() <= firstYear}
                onClick={() => movePeriod("year", -1)}
              />
              <PeriodButton
                {...bem({ element: "period-button" })}
                type="button"
                aria-label={copy.navigation.chooseYear}
                aria-keyshortcuts={copy.navigation.yearShortcut}
                tooltip={copy.navigation.shortcutHint(
                  copy.navigation.chooseYear,
                  copy.navigation.yearShortcut,
                )}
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
              </PeriodButton>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_right</MdSymbol>}
                aria-label={copy.navigation.nextYear}
                tooltip={copy.navigation.nextYearHint}
                disabled={activeDate.getFullYear() >= lastYear}
                onClick={() => movePeriod("year", 1)}
              />
            </div>
          </div>
        ) : (
          <>
            <div {...bem({ element: "period" })}>
              <PeriodButton
                {...bem({ element: "period-button" })}
                type="button"
                aria-label={copy.navigation.chooseMonthAndYear}
                aria-keyshortcuts={copy.navigation.monthAndYearShortcuts}
                tooltip={copy.navigation.shortcutHint(
                  copy.navigation.chooseMonthAndYear,
                  copy.navigation.monthAndYearShortcuts,
                )}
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
              </PeriodButton>
            </div>
            <div {...bem({ element: "navigation" })}>
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_left</MdSymbol>}
                aria-label={copy.navigation.previousMonth}
                tooltip={copy.navigation.previousMonthHint}
                disabled={endOfMonth(addMonths(activeDate, -1)) < bounds.min}
                onClick={() => movePeriod("month", -1)}
              />
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_right</MdSymbol>}
                aria-label={copy.navigation.nextMonth}
                tooltip={copy.navigation.nextMonthHint}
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
            <legend {...bem({ element: "visually-hidden" })}>{copy.navigation.chooseMonth}</legend>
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
                  <WillEmphasize>{name}</WillEmphasize>
                </PickerButton>
              );
            })}
          </fieldset>
        ) : view === "days" ? (
          <div {...bem({ element: "grid" })}>
            <table
              {...gridProps}
              {...bem({ element: "table" })}
              aria-label={formatMonthYear(activeDate)}
              ref={gridRef}
              onKeyDownCapture={(event) => {
                if (onConfirm && event.key === "Enter" && !event.repeat) {
                  if (isDateUnavailable(activeDate, constraints)) return;
                  event.preventDefault();
                  event.stopPropagation();
                  onConfirm(toIsoDate(activeDate));
                  return;
                }

                const shortcut =
                  event.shiftKey && !event.altKey && !event.ctrlKey && !event.metaKey
                    ? event.key.toLowerCase()
                    : "";
                if (shortcut === "m" || shortcut === "y") {
                  event.preventDefault();
                  event.stopPropagation();
                  transitionDatePickerElement(calendarRef.current, () => {
                    setView(shortcut === "m" ? "months" : "years");
                    requestAnimationFrame(() =>
                      calendarRef.current
                        ?.querySelector<HTMLElement>('[aria-pressed="true"]')
                        ?.focus(),
                    );
                  });
                }
              }}
            >
              <thead>
                <tr {...bem({ element: "weekdays" })}>
                  {weekdays.map(({ narrow, long }, index) => (
                    <th
                      {...bem({ element: "weekday" })}
                      key={`${long}-${index}`}
                      scope="col"
                      aria-label={long}
                      title={long}
                    >
                      {narrow}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }, (_, weekIndex) => (
                  <tr {...bem({ element: "week" })} key={weekIndex}>
                    {state.getDatesInWeek(weekIndex).map((date, index) => {
                      if (!date) return <td {...bem({ element: "cell" })} key={index} />;

                      const isoDate = date.toString();
                      const outsideMonth = date.month !== state.focusedDate.month;
                      const selected = state.isSelected(date);
                      const isToday = isoDate === todayIso;
                      const disabled = state.isCellDisabled(date) || state.isCellUnavailable(date);
                      return (
                        <CalendarDay
                          key={isoDate}
                          date={date}
                          state={state}
                          today={isToday}
                          selected={selected}
                          skipUnavailable
                          cellClassName={
                            bem({
                              element: "cell",
                              modifiers: [
                                ...(outsideMonth ? ["outside-month"] : []),
                                ...(selected ? ["selected"] : []),
                                ...(isToday ? ["today"] : []),
                                ...(disabled ? ["disabled"] : []),
                              ],
                            }).className
                          }
                          dayClassName={bem({ element: "day" }).className}
                        />
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <fieldset {...bem({ element: "years" })} ref={setYearsRef}>
            <legend {...bem({ element: "visually-hidden" })}>{copy.navigation.chooseYear}</legend>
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
                  <WillEmphasize>{formatYear(year)}</WillEmphasize>
                </PickerButton>
              );
            })}
          </fieldset>
        )}
      </div>
    </section>
  );
}
