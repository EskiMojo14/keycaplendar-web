import { CalendarDate, parseDate, today } from "@internationalized/date";

import * as copy from "./copy";

/** A calendar date in `YYYY-MM-DD` form, matching the native date input value. */
export type IsoDate = string;

const strictIsoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const strictInputDatePattern = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
export const pickerLocale = copy.enGbLocale;
export const defaultMinDate: IsoDate = "1900-01-01";
export const defaultMaxDate: IsoDate = "2100-12-31";

export function parseIsoDate(value: IsoDate | null | undefined) {
  if (!value || !strictIsoDatePattern.test(value)) return null;

  // parseDate moves year 0 to year 1 instead of rejecting it.
  if (Number(value.slice(0, 4)) < 1) return null;

  try {
    return parseDate(value);
  } catch {
    return null;
  }
}

export function getToday() {
  // getLocalTimeZone caches its first result, so a device that starts in UTC would stay in UTC.
  return today(new Intl.DateTimeFormat().resolvedOptions().timeZone);
}

export interface DateBounds {
  min: CalendarDate;
  max: CalendarDate;
}

export function getDateBounds(min: IsoDate | undefined, max: IsoDate | undefined): DateBounds {
  return {
    min: parseIsoDate(min) ?? parseDate(defaultMinDate),
    max: parseIsoDate(max) ?? parseDate(defaultMaxDate),
  };
}

export function clampDate(date: CalendarDate, { min, max }: DateBounds) {
  if (date.compare(min) < 0) return min;
  if (date.compare(max) > 0) return max;
  return date;
}

export function isOutOfBounds(date: CalendarDate, { min, max }: DateBounds) {
  return date.compare(min) < 0 || date.compare(max) > 0;
}

export interface WeekdayLabel {
  narrow: string;
  long: string;
}

export function getWeekdayLabels() {
  const narrow = new Intl.DateTimeFormat(pickerLocale, { weekday: "narrow", timeZone: "UTC" });
  const long = new Intl.DateTimeFormat(pickerLocale, { weekday: "long", timeZone: "UTC" });
  const monday = new CalendarDate(2000, 1, 3);
  const labels: Array<WeekdayLabel> = [];

  for (let offset = 0; offset < 7; offset++) {
    const day = monday.add({ days: offset }).toDate("UTC");
    labels.push({ narrow: narrow.format(day), long: long.format(day) });
  }

  return labels;
}

export function getMonthNames() {
  const formatter = new Intl.DateTimeFormat(pickerLocale, { month: "long", timeZone: "UTC" });
  const names: Array<string> = [];

  for (let month = 1; month <= 12; month++) {
    names.push(formatter.format(new CalendarDate(2000, month, 1).toDate("UTC")));
  }

  return names;
}

export function formatMonthYear(date: CalendarDate) {
  return new Intl.DateTimeFormat(pickerLocale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date.toDate("UTC"));
}

export function formatYear(year: number) {
  return new Intl.DateTimeFormat(pickerLocale, { year: "numeric", timeZone: "UTC" }).format(
    new CalendarDate(year, 1, 1).toDate("UTC"),
  );
}

export function formatHeadline(date: CalendarDate) {
  return new Intl.DateTimeFormat(pickerLocale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date.toDate("UTC"));
}

export function formatRangeHeadline(date: CalendarDate, includeYear = false) {
  return new Intl.DateTimeFormat(pickerLocale, {
    day: "numeric",
    month: "short",
    year: includeYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(date.toDate("UTC"));
}

export function formatFullDate(date: CalendarDate) {
  return new Intl.DateTimeFormat(pickerLocale, { dateStyle: "full", timeZone: "UTC" }).format(
    date.toDate("UTC"),
  );
}

/** The localized pattern shown to users for typed dates. */
export const dateInputPlaceholder = "dd/mm/yyyy";

export function formatInputDate(date: CalendarDate) {
  const [year, month, day] = date.toString().split("-");
  return `${day}/${month}/${year}`;
}

export type DateInputResult =
  | { status: "empty" }
  | { status: "valid"; date: CalendarDate }
  | { status: "invalid"; message: string };

export interface DateConstraints {
  bounds: DateBounds;
  isDateDisabled?: (date: IsoDate) => boolean;
}

export function isDateUnavailable(date: CalendarDate, constraints: DateConstraints) {
  if (isOutOfBounds(date, constraints.bounds)) return true;
  if (!constraints.isDateDisabled) return false;

  return constraints.isDateDisabled(date.toString());
}

export function parseInputDate(text: string, constraints: DateConstraints): DateInputResult {
  const trimmed = text.trim();

  if (!trimmed) return { status: "empty" };

  const inputParts = strictInputDatePattern.exec(trimmed);
  const date =
    inputParts &&
    parseIsoDate(
      `${inputParts[3]}-${inputParts[2]!.padStart(2, "0")}-${inputParts[1]!.padStart(2, "0")}`,
    );
  if (!date || date.year < 1000) {
    return { status: "invalid", message: copy.validation.invalidDate(copy.input.format) };
  }

  const { bounds } = constraints;

  if (isOutOfBounds(date, bounds)) {
    const min = formatInputDate(bounds.min);
    const max = formatInputDate(bounds.max);

    return { status: "invalid", message: copy.validation.dateOutOfRange(min, max) };
  }

  if (isDateUnavailable(date, constraints)) {
    return { status: "invalid", message: copy.validation.dateNotAllowed };
  }

  return { status: "valid", date };
}
