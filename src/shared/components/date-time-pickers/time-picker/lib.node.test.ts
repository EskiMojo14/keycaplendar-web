import { expect, test } from "vite-plus/test";

import { formatTime, parseTime } from "./lib";

test.each([
  { value: "00:00", hour: 0, minute: 0 },
  { value: "07:05", hour: 7, minute: 5 },
  { value: "12:00", hour: 12, minute: 0 },
  { value: "23:59", hour: 23, minute: 59 },
])("parses and formats the 24-hour time $value", ({ value, hour, minute }) => {
  const parsed = parseTime(value);

  expect(parsed).toEqual({ hour, minute });
  expect(formatTime({ hour, minute })).toBe(value);
});

test.each([
  null,
  undefined,
  "",
  " ",
  "7:05",
  "07:5",
  "24:00",
  "12:60",
  "07:05:00",
  " 07:05",
  "07:05 ",
  "07:05\n",
])("rejects values outside exact HH:mm form: %j", (value) => {
  expect(parseTime(value)).toBeNull();
});
