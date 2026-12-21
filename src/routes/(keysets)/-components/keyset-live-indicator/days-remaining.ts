import { parseDate, today, type CalendarDate } from "@internationalized/date";

/** Group buys ending within this many days, counting the end date, show a countdown. */
export const countdownDays = 7;

/**
 * Counts the days left in a group buy, including its end date, so a group buy
 * ending today has one day left. Uses the UTC date, as the database does when
 * deriving keyset status.
 */
export function groupBuyDaysRemaining(end: string, current: CalendarDate = today("UTC")) {
  return parseDate(end).compare(current) + 1;
}

export function groupBuyCountdown(end: string | null, current?: CalendarDate) {
  if (!end) return null;
  const days = groupBuyDaysRemaining(end, current);
  return days >= 1 && days <= countdownDays ? days : null;
}
