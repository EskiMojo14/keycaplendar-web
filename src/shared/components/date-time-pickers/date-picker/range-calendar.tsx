import { defaultRangeExtractor, useVirtualizer } from "@tanstack/react-virtual";
import { addMonths, differenceInCalendarMonths, isSameDay, startOfMonth } from "date-fns";
import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import BEMHelper from "react-bem-helper";

import { PickerButton } from "#/shared/components/date-time-pickers/picker-button";

import * as copy from "./copy";
import {
  clampDate,
  formatFullDate,
  formatMonthYear,
  getMonthWeeks,
  getWeekdayLabels,
  isDateUnavailable,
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
  onChooseDate: (date: Date) => void;
}

export function DateRangeCalendar(props: DateRangeCalendarProps) {
  "use no memo";

  const { startDate, today, constraints } = props;
  const { min, max } = constraints.bounds;
  const firstMonth = useMemo(() => startOfMonth(min), [min]);
  const monthCount = Math.max(0, differenceInCalendarMonths(max, min) + 1);
  const [initialIndex] = useState(() => {
    const anchor = clampDate(startDate ?? today, constraints.bounds);

    return differenceInCalendarMonths(anchor, min);
  });
  const scrollRef = useRef<HTMLElement>(null);
  const [focusedMonth, setFocusedMonth] = useState<number | null>(null);
  const weekdays = useMemo(getWeekdayLabels, []);
  // oxlint-disable-next-line react/incompatible-library -- Keep the mutable virtualizer inside this non-memoized component.
  const virtualizer = useVirtualizer<HTMLElement, HTMLElement>({
    count: monthCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimatedMonthHeight,
    initialOffset: initialIndex * estimatedMonthHeight,
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range);
      if (focusedMonth === null || indexes.includes(focusedMonth)) return indexes;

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

  const months = virtualizer.getVirtualItems();
  const visibleRange = virtualizer.range;

  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- Track focus leaving the scrollable calendar.
    <section
      {...bem({ element: "months" })}
      ref={scrollRef}
      aria-label={copy.calendar}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Let keyboard users scroll without focusing a date.
      tabIndex={0}
      onFocus={(event) => {
        if (event.target === event.currentTarget) setFocusedMonth(null);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocusedMonth(null);
      }}
    >
      <div {...bem({ element: "month-list" })} style={{ blockSize: virtualizer.getTotalSize() }}>
        {months.map(({ key, index, start }) => {
          const tabbable =
            visibleRange !== null &&
            index >= visibleRange.startIndex &&
            index <= visibleRange.endIndex;

          return (
            <section
              {...bem({ element: "month" })}
              key={key}
              data-index={index}
              ref={virtualizer.measureElement}
              style={{ insetBlockStart: start }}
              onFocus={() => setFocusedMonth(index)}
            >
              <RangeMonth
                {...props}
                firstMonth={firstMonth}
                monthIndex={index}
                weekdays={weekdays}
                tabbable={tabbable}
              />
            </section>
          );
        })}
      </div>
    </section>
  );
}

interface RangeMonthProps extends DateRangeCalendarProps {
  firstMonth: Date;
  monthIndex: number;
  weekdays: Array<WeekdayLabel>;
  tabbable: boolean;
}

const RangeMonth = memo(function RangeMonth({
  firstMonth,
  monthIndex,
  weekdays,
  tabbable,
  startDate,
  endDate,
  today,
  constraints,
  onChooseDate,
}: RangeMonthProps) {
  const month = addMonths(firstMonth, monthIndex);
  const monthLabel = formatMonthYear(month);
  const weeks = getMonthWeeks(month);

  return (
    <>
      <h2 {...bem({ element: "month-title" })}>{monthLabel}</h2>
      <table {...bem({ element: "table" })} aria-label={monthLabel}>
        <thead>
          <tr {...bem({ element: "weekdays" })}>
            {weekdays.map(({ narrow, long }) => (
              <th {...bem({ element: "weekday" })} key={long} scope="col" aria-label={long}>
                {narrow}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr {...bem({ element: "week" })} key={toIsoDate(week[0] ?? month)}>
              {week.map((date) => {
                const isoDate = toIsoDate(date);
                if (date.getMonth() !== month.getMonth()) {
                  return <td {...bem({ element: "cell" })} key={isoDate} />;
                }

                const selectedStart = startDate ? isSameDay(date, startDate) : false;
                const selectedEnd = endDate ? isSameDay(date, endDate) : false;
                const inRange = startDate && endDate && date >= startDate && date <= endDate;
                const disabled = isDateUnavailable(date, constraints);

                return (
                  <td
                    {...bem({
                      element: "cell",
                      modifiers: [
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
                      tabIndex={tabbable ? undefined : -1}
                      aria-label={formatFullDate(date)}
                      aria-current={isSameDay(date, today) ? "date" : undefined}
                      aria-pressed={selectedStart || selectedEnd}
                      disabled={disabled}
                      onClick={() => onChooseDate(date)}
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
    </>
  );
});
