import { createCalendar, endOfMonth, parseDate } from "@internationalized/date";
import type { CalendarDate, DateValue } from "@internationalized/date";
import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { I18nProvider } from "react-aria/I18nProvider";
import { useCalendar, useCalendarGrid } from "react-aria/useCalendar";
import BEMHelper from "react-bem-helper";
import { useCalendarState } from "react-stately/useCalendarState";
import type { CalendarState } from "react-stately/useCalendarState";

import { CalendarDay } from "./calendar-day";
import * as copy from "./copy";
import {
  clampDate,
  formatMonthYear,
  getWeekdayLabels,
  parseIsoDate,
  pickerLocale,
  toIsoDate,
} from "./lib";
import type { DateConstraints, WeekdayLabel } from "./lib";

const bem = BEMHelper("date-range-picker");
const estimatedMonthHeight = 400;

interface DateRangeCalendarProps {
  startDate: Date | null;
  endDate: Date | null;
  today: Date;
  constraints: DateConstraints;
  onChooseDate: (date: string) => void;
}

export function DateRangeCalendar(props: DateRangeCalendarProps) {
  return (
    <I18nProvider locale={pickerLocale}>
      <DateRangeCalendarContent {...props} />
    </I18nProvider>
  );
}

function DateRangeCalendarContent({
  startDate,
  endDate,
  today,
  constraints,
  onChooseDate,
}: DateRangeCalendarProps) {
  "use no memo";

  const { bounds, isDateDisabled } = constraints;
  const { min, max } = bounds;
  const firstMonth = useMemo(() => parseDate(toIsoDate(min)).set({ day: 1 }), [min]);
  const lastMonth = parseDate(toIsoDate(max));
  const monthCount = Math.max(
    0,
    (lastMonth.year - firstMonth.year) * 12 + lastMonth.month - firstMonth.month + 1,
  );
  const [anchor] = useState(() => clampDate(startDate ?? today, bounds));
  const anchorMonth = parseDate(toIsoDate(anchor));
  const initialIndex =
    (anchorMonth.year - firstMonth.year) * 12 + anchorMonth.month - firstMonth.month;
  const scrollRef = useRef<HTMLElement>(null);
  const weekdays = useMemo(getWeekdayLabels, []);
  const start = startDate && toIsoDate(startDate);
  const end = endDate && toIsoDate(endDate);
  const todayIso = toIsoDate(today);
  const availability = useCallback(
    (date: DateValue) => isDateDisabled?.(date.toString()) ?? false,
    [isDateDisabled],
  );
  const calendarOptions = {
    "aria-label": copy.calendar,
    locale: pickerLocale,
    createCalendar,
    firstDayOfWeek: "mon" as const,
    minValue: parseDate(toIsoDate(min)),
    maxValue: parseDate(toIsoDate(max)),
    isDateUnavailable: availability,
  };
  // Keep the Material start-then-end draft policy independent of day activation.
  const calendarState = useCalendarState<CalendarDate>({
    ...calendarOptions,
    defaultFocusedValue: parseDate(toIsoDate(anchor)),
    value: null,
    onChange: (date) => onChooseDate(date.toString()),
  });
  const state = {
    ...calendarState,
    // The virtual list, not the keyboard focus month, determines which months are visible.
    isCellDisabled: (date: CalendarDate) => calendarState.isInvalid(date),
  };
  useCalendar(calendarOptions, state);
  const focusedMonth =
    (state.focusedDate.year - firstMonth.year) * 12 + state.focusedDate.month - firstMonth.month;
  // oxlint-disable-next-line react/incompatible-library -- Keep the mutable virtualizer inside this non-memoized component.
  const virtualizer = useVirtualizer<HTMLElement, HTMLElement>({
    count: monthCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimatedMonthHeight,
    initialOffset: initialIndex * estimatedMonthHeight,
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      if (indexes.includes(focusedMonth)) return indexes;

      // Scrolling must not unmount the date that currently owns keyboard focus.
      return [...indexes, focusedMonth].toSorted((a, b) => a - b);
    },
  });

  useLayoutEffect(() => {
    const scrollElement = scrollRef.current;
    if (!scrollElement || initialIndex === 0) return undefined;

    const positionAtStart = () => {
      if (!scrollElement.clientHeight) return;
      virtualizer.scrollToIndex(initialIndex, { align: "start" });
      observer.disconnect();
    };

    // The native dialog has no layout until it is shown.
    const observer = new ResizeObserver(positionAtStart);
    observer.observe(scrollElement);
    positionAtStart();

    return () => observer.disconnect();
  }, [initialIndex, virtualizer]);

  return (
    <section
      {...bem({ element: "months" })}
      ref={scrollRef}
      aria-label={copy.calendar}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Let keyboard users scroll without focusing a date.
      tabIndex={0}
    >
      <div {...bem({ element: "month-list" })} style={{ blockSize: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map(({ key, index, start: blockStart }) => {
          const month = firstMonth.add({ months: index });
          return (
            <section
              {...bem({ element: "month" })}
              key={key}
              data-index={index}
              ref={virtualizer.measureElement}
              style={{ insetBlockStart: blockStart }}
            >
              <RangeMonth
                month={month}
                state={state}
                weekdays={weekdays}
                start={start}
                end={end}
                today={todayIso}
              />
            </section>
          );
        })}
      </div>
    </section>
  );
}

interface RangeMonthProps {
  month: CalendarDate;
  state: CalendarState;
  weekdays: Array<WeekdayLabel>;
  start: string | null;
  end: string | null;
  today: string;
}

function RangeMonth({ month, state, weekdays, start, end, today }: RangeMonthProps) {
  const monthDate = parseIsoDate(month.toString());
  if (!monthDate) throw new Error("Expected a valid Gregorian calendar month");
  const monthLabel = formatMonthYear(monthDate);
  const { gridProps } = useCalendarGrid({ startDate: month, endDate: endOfMonth(month) }, state);

  return (
    <>
      <h2 {...bem({ element: "month-title" })}>{monthLabel}</h2>
      <table
        {...gridProps}
        {...bem({ element: "table" })}
        aria-label={monthLabel}
        aria-multiselectable="true"
      >
        <thead>
          <tr {...bem({ element: "weekdays" })}>
            {weekdays.map(({ narrow, long }) => (
              <th
                {...bem({ element: "weekday" })}
                key={long}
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
              {state.getDatesInWeek(weekIndex, month).map((date, index) => {
                if (!date || date.month !== month.month) {
                  return <td {...bem({ element: "cell" })} key={index} />;
                }

                const isoDate = date.toString();
                const selectedStart = isoDate === start;
                const selectedEnd = isoDate === end;
                const inRange = start && end && isoDate >= start && isoDate <= end;

                return (
                  <CalendarDay
                    key={isoDate}
                    date={date}
                    state={state}
                    today={isoDate === today}
                    selected={selectedStart || selectedEnd}
                    cellClassName={
                      bem({
                        element: "cell",
                        modifiers: [
                          ...(inRange ? ["in-range"] : []),
                          ...(selectedStart ? ["range-start"] : []),
                          ...(selectedEnd ? ["range-end"] : []),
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
    </>
  );
}
