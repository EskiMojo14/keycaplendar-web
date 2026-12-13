import { parseDate, type CalendarDate } from "@internationalized/date";

import type { Enums } from "#types/supabase";

import * as copy from "./copy";

const dayMonthFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const fullDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const monthYearFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const yearFormatter = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  timeZone: "UTC",
});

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

export function formatInterestCheckDate(icDate: string) {
  const date = parseDate(icDate);
  return copy.interestCheckPosted(fullDateFormatter.format(date.toDate("UTC")));
}

export function formatKeysetPeriod({ start, startPrecision, end }: KeysetPeriodInput) {
  const startDate = start ? parseDate(start) : null;
  const endDate = end ? parseDate(end) : null;
  const formattedStart = startDate
    ? formatStartDate(startDate, startPrecision, endDate?.year === startDate.year)
    : null;
  const formattedEnd = endDate ? fullDateFormatter.format(endDate.toDate("UTC")) : null;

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
      return sameYearAsEnd ? dayMonthFormatter.format(utcDate) : fullDateFormatter.format(utcDate);
    case "month":
      return monthYearFormatter.format(utcDate);
    case "quarter":
      return copy.quarterPeriod(Math.ceil(date.month / 3), date.year);
    case "year":
      return yearFormatter.format(utcDate);
    default:
      throw new Error("Unsupported group-buy launch precision.");
  }
}
