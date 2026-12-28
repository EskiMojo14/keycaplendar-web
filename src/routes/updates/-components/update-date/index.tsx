import { dayMonthYearLong } from "#/shared/lib/intl/dates";

interface UpdateDateProps {
  /** An ISO date, such as `2026-12-24`. */
  date: string;
}

export function UpdateDate({ date }: UpdateDateProps) {
  return <time dateTime={date}>{dayMonthYearLong.format(new Date(date))}</time>;
}
