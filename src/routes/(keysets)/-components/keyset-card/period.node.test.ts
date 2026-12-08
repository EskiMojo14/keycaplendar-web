import { expect, test } from "vite-plus/test";

import { formatKeysetPeriod, formatKeysetSupportingDate, type KeysetPeriodInput } from "./period";

interface PeriodCase {
  name: string;
  input: KeysetPeriodInput;
  expected: string | null;
}

const periodCases: Array<PeriodCase> = [
  {
    name: "formats an exact date range in British English",
    input: { start: "2024-07-18", startPrecision: "day", end: "2024-08-13" },
    expected: "18 Jul until 13 Aug 2024",
  },
  {
    name: "keeps the year on both dates when a range crosses years",
    input: { start: "2024-12-28", startPrecision: "day", end: "2025-01-05" },
    expected: "28 Dec 2024 until 5 Jan 2025",
  },
  {
    name: "preserves week-level launch precision",
    input: { start: "2024-10-14", startPrecision: "week", end: "2024-10-20" },
    expected: "week commencing 14 Oct 2024 until 20 Oct 2024",
  },
  {
    name: "preserves month-level launch precision",
    input: { start: "2026-07-01", startPrecision: "month", end: null },
    expected: "From July 2026",
  },
  {
    name: "preserves quarter-level launch precision",
    input: { start: "2026-07-01", startPrecision: "quarter", end: null },
    expected: "From Q3 2026",
  },
  {
    name: "preserves year-level launch precision",
    input: { start: "2026-01-01", startPrecision: "year", end: null },
    expected: "From 2026",
  },
  {
    name: "shows a known end date without inventing a start",
    input: { start: null, startPrecision: "day", end: "2024-08-13" },
    expected: "Until 13 Aug 2024",
  },
  {
    name: "omits the period when neither date is known",
    input: { start: null, startPrecision: "day", end: null },
    expected: null,
  },
];

test.each(periodCases)("$name", ({ input, expected }) => {
  expect(formatKeysetPeriod(input)).toBe(expected);
});

test("shows the interest-check date only when both group-buy dates are missing", () => {
  const dates = { icDate: "2019-10-31", start: null, startPrecision: "day", end: null } as const;
  expect(formatKeysetSupportingDate(dates)).toBe("IC posted 31 Oct 2019");
  expect(formatKeysetSupportingDate({ ...dates, start: "2020-01-07" })).toBe("From 7 Jan 2020");
  expect(formatKeysetSupportingDate({ ...dates, end: "2020-01-31" })).toBe("Until 31 Jan 2020");
});
