/** Formats in UTC, so the server and browser render the same day. */
const utcFormat = (options: Omit<Intl.DateTimeFormatOptions, "timeZone">) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" });

/** Such as "4 Mar". */
export const dayMonth = utcFormat({ day: "numeric", month: "short" });

/** Such as "4 Mar 2026". */
export const dayMonthYear = utcFormat({ day: "numeric", month: "short", year: "numeric" });

/** Such as "4 March 2026". */
export const dayMonthYearLong = utcFormat({ dateStyle: "long" });

/** Such as "4 Mar 2026, 14:30". Say that the time is in UTC wherever it is shown. */
export const dateTime = utcFormat({ dateStyle: "medium", timeStyle: "short" });

/** Such as "March 2026". */
export const monthYear = utcFormat({ month: "long", year: "numeric" });

/** Such as "Mar 2026". */
export const monthYearShort = utcFormat({ month: "short", year: "numeric" });

const monthShort = utcFormat({ month: "short" });

/** Every month in order, from "Jan" to "Dec". */
export const monthNamesShort = Array.from({ length: 12 }, (_, month) =>
  monthShort.format(Date.UTC(2000, month, 1)),
);

/** Such as "2026". */
export const yearOnly = utcFormat({ year: "numeric" });
