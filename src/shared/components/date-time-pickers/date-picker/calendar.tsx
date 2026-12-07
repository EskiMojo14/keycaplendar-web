import {
  createCalendar,
  endOfMonth,
  endOfYear,
  parseDate,
  startOfMonth,
  startOfYear,
} from "@internationalized/date";
import type { CalendarDate, DateValue } from "@internationalized/date";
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
  const boundedCalendarDate = parseDate(toIsoDate(boundedDate));
  const minCalendarDate = parseDate(toIsoDate(min));
  const maxCalendarDate = parseDate(toIsoDate(max));
  const boundedDay = boundedCalendarDate.calendar.toJulianDay(boundedCalendarDate);
  const maxDistance = Math.max(
    boundedDay - minCalendarDate.calendar.toJulianDay(minCalendarDate),
    maxCalendarDate.calendar.toJulianDay(maxCalendarDate) - boundedDay,
  );

  for (let distance = 0; distance <= maxDistance; distance++) {
    const before = boundedCalendarDate.subtract({ days: distance });
    if (before.compare(minCalendarDate) >= 0) {
      const candidate = fromCalendarDate(before);
      if (!isDateUnavailable(candidate, constraints)) return candidate;
    }

    if (distance === 0) continue;

    const after = boundedCalendarDate.add({ days: distance });
    if (after.compare(maxCalendarDate) <= 0) {
      const candidate = fromCalendarDate(after);
      if (!isDateUnavailable(candidate, constraints)) return candidate;
    }
  }

  return null;
}

function fromCalendarDate(date: CalendarDate) {
  const result = parseIsoDate(date.toString());
  if (!result) throw new Error("Expected a valid Gregorian calendar date");
  return result;
}

function findAvailableDateInDirection(date: Date, direction: -1 | 1, constraints: DateConstraints) {
  const { min, max } = constraints.bounds;
  let calendarDate = parseDate(toIsoDate(date));
  while (calendarDate.toString() >= toIsoDate(min) && calendarDate.toString() <= toIsoDate(max)) {
    const candidate = fromCalendarDate(calendarDate);
    if (!isDateUnavailable(candidate, constraints)) return candidate;
    const next = calendarDate.add({ days: direction });
    if (next.compare(calendarDate) === 0) break;
    calendarDate = next;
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
  const calendarTarget = parseDate(toIsoDate(target));
  const calendarMin = parseDate(toIsoDate(min));
  const calendarMax = parseDate(toIsoDate(max));
  const periodStart =
    period === "month" ? startOfMonth(calendarTarget) : startOfYear(calendarTarget);
  const periodEnd = period === "month" ? endOfMonth(calendarTarget) : endOfYear(calendarTarget);
  if (periodEnd.compare(calendarMin) < 0 || periodStart.compare(calendarMax) > 0) return null;

  const periodBounds = {
    min: periodStart.compare(calendarMin) < 0 ? min : fromCalendarDate(periodStart),
    max: periodEnd.compare(calendarMax) > 0 ? max : fromCalendarDate(periodEnd),
  };
  const inPeriod = findNearestAvailableDate(target, { ...constraints, bounds: periodBounds });
  if (inPeriod) return inPeriod;

  // Only an empty period can be skipped, and only in the direction of travel.
  const edge = parseDate(toIsoDate(step === 1 ? periodBounds.max : periodBounds.min));
  const next = edge.add({ days: step });
  if (next.compare(edge) === 0) return null;
  return findAvailableDateInDirection(fromCalendarDate(next), step, constraints);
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
  const minCalendarDate = parseDate(toIsoDate(bounds.min));
  const maxCalendarDate = parseDate(toIsoDate(bounds.max));
  const activeCalendarDate = parseDate(toIsoDate(activeDate));
  const firstYear = minCalendarDate.year;
  const lastYear = maxCalendarDate.year;
  const today = getToday();
  const monthNames = useMemo(() => getMonthNames(), []);

  const updateActiveDate = (date: Date) => {
    const nextValue = toIsoDate(date);
    const activeValue = toIsoDate(activeDate);
    if (nextValue === activeValue) return;
    if (nextValue.slice(0, 7) === activeValue.slice(0, 7)) {
      setActiveDate(date);
    } else {
      const direction = nextValue < activeValue ? "previous" : "next";
      transitionDatePickerElement(calendarRef.current, () => setActiveDate(date), direction);
    }
  };
  const availability = useCallback(
    (date: DateValue) => isDateDisabled?.(date.toString()) ?? false,
    [isDateDisabled],
  );
  const firstDay = startOfMonth(activeCalendarDate);
  const lastDay = endOfMonth(activeCalendarDate);
  const previousMonthDisabled = firstDay.compare(startOfMonth(minCalendarDate)) <= 0;
  const nextMonthDisabled = firstDay.compare(startOfMonth(maxCalendarDate)) >= 0;
  const focusMonthEdge = (direction: 1 | -1) => {
    const monthBounds = {
      min: firstDay.compare(minCalendarDate) > 0 ? fromCalendarDate(firstDay) : bounds.min,
      max: lastDay.compare(maxCalendarDate) < 0 ? fromCalendarDate(lastDay) : bounds.max,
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
      const target = fromCalendarDate(date);
      if (toIsoDate(target) === toIsoDate(activeDate)) return;
      const direction = toIsoDate(target) < toIsoDate(activeDate) ? -1 : 1;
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
    const next = activeCalendarDate.add(period === "month" ? { months: step } : { years: step });
    const target = fromCalendarDate(next);
    const availableDate = findAvailablePeriodDate(target, period, step, constraints);
    if (!availableDate) return;

    const direction = step === 1 ? "next" : "previous";
    transitionDatePickerElement(calendarRef.current, () => setActiveDate(availableDate), direction);
  };
  const chooseMonth = (month: number) => {
    const monthStart = activeCalendarDate.set({ month: month + 1, day: 1 });
    if (
      endOfMonth(monthStart).compare(minCalendarDate) < 0 ||
      monthStart.compare(maxCalendarDate) > 0
    )
      return;
    const target = fromCalendarDate(activeCalendarDate.set({ month: month + 1 }));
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
    const target = fromCalendarDate(activeCalendarDate.set({ year }));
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
                disabled={previousMonthDisabled}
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
                {monthNames[activeCalendarDate.month - 1]}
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
                disabled={nextMonthDisabled}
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
                disabled={activeCalendarDate.year <= firstYear}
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
                {formatYear(activeCalendarDate.year)}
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
                disabled={activeCalendarDate.year >= lastYear}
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
                disabled={previousMonthDisabled}
                onClick={() => movePeriod("month", -1)}
              />
              <IconButton
                color="standard"
                size="small"
                icon={<MdSymbol size={24}>chevron_right</MdSymbol>}
                aria-label={copy.navigation.nextMonth}
                tooltip={copy.navigation.nextMonthHint}
                disabled={nextMonthDisabled}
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
              const monthStart = activeCalendarDate.set({ month: month + 1, day: 1 });
              const selected = month + 1 === activeCalendarDate.month;
              const disabled =
                endOfMonth(monthStart).compare(minCalendarDate) < 0 ||
                monthStart.compare(maxCalendarDate) > 0;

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
              const selected = activeCalendarDate.year === year;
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
