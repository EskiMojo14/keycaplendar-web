import { addDays, format, isValid, parse, startOfWeek, type Day } from "date-fns";

import * as copy from "./copy";

/** A calendar date in `YYYY-MM-DD` form, matching the native date input value. */
export type IsoDate = string;

const isoPattern = "yyyy-MM-dd";
const strictIsoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
const strictInputDatePattern = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const referenceDate = new Date(2000, 0, 1);
// Preserve the civil value when a time zone normalises a skipped calendar day.
const parsedIsoDates = new WeakMap<Date, { timestamp: number; value: IsoDate }>();
export const pickerLocale = copy.enGbLocale;
export const defaultMinDate: IsoDate = "1900-01-01";
export const defaultMaxDate: IsoDate = "2100-12-31";
const weekStartsOn: Day = 1;

export function parseIsoDate(value: IsoDate | null | undefined) {
  if (!value || !strictIsoDatePattern.test(value)) return null;

  if (Number(value.slice(0, 4)) < 1) return null;

  const date = parse(value, isoPattern, referenceDate);
  if (!isValid(date)) return null;

  parsedIsoDates.set(date, { timestamp: date.getTime(), value });
  return date;
}

export function toIsoDate(date: Date): IsoDate {
  const parsedValue = parsedIsoDates.get(date);
  if (parsedValue?.timestamp === date.getTime()) return parsedValue.value;

  return format(date, isoPattern);
}

export interface DateBounds {
  min: Date;
  max: Date;
}

export function getDateBounds(min: IsoDate | undefined, max: IsoDate | undefined): DateBounds {
  const minDate = parseIsoDate(min) ?? parse(defaultMinDate, isoPattern, referenceDate);
  const maxDate = parseIsoDate(max) ?? parse(defaultMaxDate, isoPattern, referenceDate);

  return { min: minDate, max: maxDate };
}

export function clampDate(date: Date, bounds: DateBounds) {
  const value = toIsoDate(date);
  if (value < toIsoDate(bounds.min)) return bounds.min;
  if (value > toIsoDate(bounds.max)) return bounds.max;
  return date;
}

export function isOutOfBounds(date: Date, bounds: DateBounds) {
  const value = toIsoDate(date);
  return value < toIsoDate(bounds.min) || value > toIsoDate(bounds.max);
}

export interface WeekdayLabel {
  narrow: string;
  long: string;
}

export function getWeekdayLabels() {
  const narrow = new Intl.DateTimeFormat(pickerLocale, { weekday: "narrow" });
  const long = new Intl.DateTimeFormat(pickerLocale, { weekday: "long" });
  const firstDay = startOfWeek(referenceDate, { weekStartsOn });
  const labels: Array<WeekdayLabel> = [];

  for (let offset = 0; offset < 7; offset++) {
    const day = addDays(firstDay, offset);
    labels.push({ narrow: narrow.format(day), long: long.format(day) });
  }

  return labels;
}

export function getMonthNames() {
  const formatter = new Intl.DateTimeFormat(pickerLocale, { month: "long" });
  const names: Array<string> = [];

  for (let month = 0; month < 12; month++) {
    names.push(formatter.format(new Date(2000, month, 1)));
  }

  return names;
}

export function formatMonthYear(date: Date) {
  return new Intl.DateTimeFormat(pickerLocale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcCalendarDate(date));
}

export function formatYear(year: number) {
  const date = new Date(0);
  date.setUTCFullYear(year, 0, 1);
  return new Intl.DateTimeFormat(pickerLocale, { year: "numeric", timeZone: "UTC" }).format(date);
}

export function formatHeadline(date: Date) {
  return new Intl.DateTimeFormat(pickerLocale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(toUtcCalendarDate(date));
}

export function formatRangeHeadline(date: Date, includeYear = false) {
  return new Intl.DateTimeFormat(pickerLocale, {
    day: "numeric",
    month: "short",
    year: includeYear ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(toUtcCalendarDate(date));
}

export function formatFullDate(date: Date) {
  return new Intl.DateTimeFormat(pickerLocale, { dateStyle: "full", timeZone: "UTC" }).format(
    toUtcCalendarDate(date),
  );
}

function toUtcCalendarDate(date: Date) {
  const [year, month, day] = toIsoDate(date).split("-").map(Number);
  const utcDate = new Date(0);
  utcDate.setUTCFullYear(year!, month! - 1, day);
  utcDate.setUTCHours(0, 0, 0, 0);
  return utcDate;
}

export interface DateInputFormat {
  /** A date-fns pattern for formatting and parsing typed dates. */
  pattern: string;
  /** The localized pattern shown to users, such as `dd/mm/yyyy`. */
  placeholder: string;
}

export const dateInputFormat: DateInputFormat = {
  pattern: "dd/MM/yyyy",
  placeholder: "dd/mm/yyyy",
};

export function formatInputDate(date: Date) {
  const [year, month, day] = toIsoDate(date).split("-");
  return `${day}/${month}/${year}`;
}

export type DateInputResult =
  | { status: "empty" }
  | { status: "valid"; date: Date }
  | { status: "invalid"; message: string };

export interface DateConstraints {
  bounds: DateBounds;
  isDateDisabled?: (date: IsoDate) => boolean;
}

export function isDateUnavailable(date: Date, constraints: DateConstraints) {
  if (isOutOfBounds(date, constraints.bounds)) return true;
  if (!constraints.isDateDisabled) return false;
  const isoDate = toIsoDate(date);

  return constraints.isDateDisabled(isoDate);
}

export function parseInputDate(text: string, constraints: DateConstraints): DateInputResult {
  const trimmed = text.trim();

  if (!trimmed) return { status: "empty" };

  const inputParts = strictInputDatePattern.exec(trimmed);
  if (!inputParts) {
    return { status: "invalid", message: copy.validation.invalidDate(copy.input.format) };
  }

  const date = parse(trimmed, dateInputFormat.pattern, referenceDate);

  if (!isValid(date) || date.getFullYear() < 1000) {
    return { status: "invalid", message: copy.validation.invalidDate(copy.input.format) };
  }

  const value = `${inputParts[3]}-${inputParts[2]!.padStart(2, "0")}-${inputParts[1]!.padStart(2, "0")}`;
  parsedIsoDates.set(date, { timestamp: date.getTime(), value });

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
