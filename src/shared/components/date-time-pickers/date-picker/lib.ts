import {
  addDays,
  addMonths,
  addYears,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isValid,
  max as latest,
  min as earliest,
  parse,
  startOfDay,
  startOfMonth,
  startOfWeek,
  type Day,
} from "date-fns";

import * as copy from "./copy";

/** A calendar date in `YYYY-MM-DD` form, matching the native date input value. */
export type IsoDate = string;

const isoPattern = "yyyy-MM-dd";
const referenceDate = new Date(2000, 0, 1);
export const pickerLocale = copy.enGbLocale;
export const defaultMinDate: IsoDate = "1900-01-01";
export const defaultMaxDate: IsoDate = "2100-12-31";
export const weekStartsOn: Day = 1;

export function parseIsoDate(value: IsoDate | null | undefined) {
  if (!value) return null;
  const date = parse(value, isoPattern, referenceDate);

  return isValid(date) ? date : null;
}

export function toIsoDate(date: Date): IsoDate {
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
  const capped = earliest([date, bounds.max]);

  return latest([bounds.min, capped]);
}

export function isOutOfBounds(date: Date, bounds: DateBounds) {
  return isBefore(date, bounds.min) || isAfter(date, bounds.max);
}

/** Six full weeks, so every month occupies the same height. */
export function getMonthWeeks(month: Date) {
  const firstShown = startOfWeek(startOfMonth(month), { weekStartsOn });
  const weeks: Array<Array<Date>> = [];

  for (let week = 0; week < 6; week++) {
    const days: Array<Date> = [];

    for (let day = 0; day < 7; day++) {
      days.push(addDays(firstShown, week * 7 + day));
    }

    weeks.push(days);
  }

  return weeks;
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
  return new Intl.DateTimeFormat(pickerLocale, { month: "long", year: "numeric" }).format(date);
}

export function formatYear(year: number) {
  return new Intl.DateTimeFormat(pickerLocale, { year: "numeric" }).format(new Date(year, 0, 1));
}

export function formatHeadline(date: Date) {
  return new Intl.DateTimeFormat(pickerLocale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatRangeHeadline(date: Date, includeYear = false) {
  return new Intl.DateTimeFormat(pickerLocale, {
    day: "numeric",
    month: "short",
    year: includeYear ? "numeric" : undefined,
  }).format(date);
}

export function formatFullDate(date: Date) {
  return new Intl.DateTimeFormat(pickerLocale, { dateStyle: "full" }).format(date);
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
  return format(date, dateInputFormat.pattern);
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

  const date = parse(trimmed, dateInputFormat.pattern, referenceDate);

  if (!isValid(date) || date.getFullYear() < 1000) {
    return { status: "invalid", message: copy.invalidDate(copy.dateFormat) };
  }

  const { bounds } = constraints;

  if (isOutOfBounds(date, bounds)) {
    const min = formatInputDate(bounds.min);
    const max = formatInputDate(bounds.max);

    return { status: "invalid", message: copy.dateOutOfRange(min, max) };
  }

  if (isDateUnavailable(date, constraints)) {
    return { status: "invalid", message: copy.dateNotAllowed };
  }

  return { status: "valid", date };
}

export interface DateNavigation {
  key: string;
  shiftKey: boolean;
  rtl: boolean;
}

/** Follows the APG date picker dialog grid keyboard model. */
export function getNavigationTarget(date: Date, navigation: DateNavigation) {
  const { key, shiftKey, rtl } = navigation;
  const forward = rtl ? -1 : 1;

  switch (key) {
    case "ArrowLeft":
      return addDays(date, -forward);
    case "ArrowRight":
      return addDays(date, forward);
    case "ArrowUp":
      return addDays(date, -7);
    case "ArrowDown":
      return addDays(date, 7);
    case "Home":
      return startOfWeek(date, { weekStartsOn });
    case "End":
      return startOfDay(endOfWeek(date, { weekStartsOn }));
    case "PageUp":
      return shiftKey ? addYears(date, -1) : addMonths(date, -1);
    case "PageDown":
      return shiftKey ? addYears(date, 1) : addMonths(date, 1);
    default:
      return null;
  }
}
