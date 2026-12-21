import { parseDate } from "@internationalized/date";
import { expect, test } from "vite-plus/test";

import { groupBuyCountdown, groupBuyDaysRemaining } from "./days-remaining";

const current = parseDate("2026-12-21");

test("counts the end date as a remaining day", () => {
  expect(groupBuyDaysRemaining("2026-12-21", current)).toBe(1);
  expect(groupBuyDaysRemaining("2026-12-27", current)).toBe(7);
  expect(groupBuyDaysRemaining("2027-01-03", current)).toBe(14);
});

test.each([
  { end: "2026-12-21", expected: 1 },
  { end: "2026-12-27", expected: 7 },
  { end: "2026-12-28", expected: null },
  { end: "2026-12-20", expected: "ended" },
  { end: null, expected: null },
])("shows a countdown for $end: $expected", ({ end, expected }) => {
  expect(groupBuyCountdown(end, current)).toBe(expected);
});
