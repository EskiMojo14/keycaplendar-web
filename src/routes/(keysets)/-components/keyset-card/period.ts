import { parseDate, type CalendarDate } from "@internationalized/date";

import type { KeysetRecordDate } from "#/routes/(keysets)/-components/keyset-group";
import { dayMonth, dayMonthYear, monthYear, yearOnly } from "#/shared/lib/intl/dates";
import type { Keyset } from "#/shared/lib/keysets";
import type { Enums } from "#types/supabase";

import * as copy from "./copy";

export interface KeysetPeriodInput {
  start: string | null;
  startPrecision: Enums<"date_precision">;
  end: string | null;
}

export interface KeysetSupportingDateInput extends KeysetPeriodInput {
  icDate: string;
}

export function formatKeysetSupportingDate({ icDate, ...period }: KeysetSupportingDateInput) {
  const groupBuyPeriod = formatKeysetPeriod(period);
  if (groupBuyPeriod) return groupBuyPeriod;
  return formatInterestCheckDate(icDate);
}

/** Formats when a keyset was added to the catalogue or last updated. */
export function formatKeysetRecordDate(
  keyset: Pick<Keyset, KeysetRecordDate>,
  recordDate: KeysetRecordDate,
) {
  const date = dayMonthYear.format(new Date(keyset[recordDate]));
  return recordDate === "created_at" ? copy.added(date) : copy.updated(date);
}

export function formatInterestCheckDate(icDate: string) {
  const date = parseDate(icDate);
  return copy.interestCheckPosted(dayMonthYear.format(date.toDate("UTC")));
}

export function formatKeysetPeriod({ start, startPrecision, end }: KeysetPeriodInput) {
  const startDate = start ? parseDate(start) : null;
  const endDate = end ? parseDate(end) : null;
  const formattedStart = startDate
    ? formatStartDate(startDate, startPrecision, endDate?.year === startDate.year)
    : null;
  const formattedEnd = endDate ? dayMonthYear.format(endDate.toDate("UTC")) : null;

  return copy.groupBuyPeriod(formattedStart, formattedEnd);
}

function formatStartDate(
  date: CalendarDate,
  precision: Enums<"date_precision">,
  sameYearAsEnd: boolean,
) {
  const utcDate = date.toDate("UTC");

  switch (precision) {
    case "day":
      return sameYearAsEnd ? dayMonth.format(utcDate) : dayMonthYear.format(utcDate);
    case "month":
      return monthYear.format(utcDate);
    case "quarter":
      return copy.quarterPeriod(Math.ceil(date.month / 3), date.year);
    case "year":
      return yearOnly.format(utcDate);
    default:
      throw new Error("Unsupported group-buy launch precision.");
  }
}
