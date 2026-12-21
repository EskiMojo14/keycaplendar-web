import { parseDate, type CalendarDate } from "@internationalized/date";

/** Group buys ending within this many days, counting the end date, show a countdown. */
export const countdownDays = 7;

/**
 * Counts the days left in a group buy, including its end date, so a group buy
 * ending today has one day left. Pass the UTC date, as the database uses it when
 * deriving keyset status.
 */
export function groupBuyDaysRemaining(end: string, current: CalendarDate) {
  return parseDate(end).compare(current) + 1;
}

/**
 * Returns the days left during a group buy's final week, `"ended"` once its end
 * date has passed, or `null` when it shows no countdown.
 */
export function groupBuyCountdown(end: string | null, current: CalendarDate) {
  if (!end) return null;
  const days = groupBuyDaysRemaining(end, current);
  if (days < 1) return "ended";
  return days <= countdownDays ? days : null;
}
