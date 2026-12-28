import * as childProcess from "node:child_process";
import * as url from "node:url";
import * as util from "node:util";

import { expect, onTestFinished, test, vi } from "vite-plus/test";

import {
  formatInputDate,
  formatYear,
  getDateBounds,
  getToday,
  isDateUnavailable,
  parseInputDate,
  parseIsoDate,
} from "./lib";

const runProcess = util.promisify(childProcess.execFile);
const vitePlusPackage = import.meta.resolve("vite-plus/package.json");
const vpxPath = url.fileURLToPath(new URL("./bin/vpx", vitePlusPackage));
const timeZoneFixture = import.meta.resolve("#test/node/fixtures/date-picker-time-zone.ts");
const timeZoneFixturePath = url.fileURLToPath(timeZoneFixture);

test.each(["0001-01-01", "0099-12-31", "1000-01-01", "2000-02-29", "9999-12-31"])(
  "round-trips the canonical stored date %s",
  (value) => {
    const date = parseIsoDate(value);
    if (!date) throw new Error(`Expected ${value} to parse.`);

    expect(date.toString()).toBe(value);
  },
);

test.each([
  null,
  undefined,
  "",
  "2026-2-1",
  "2026-02-1",
  "2026-2-01",
  " 2026-02-01",
  "2026-02-01 ",
  "2026-02-01T00:00:00Z",
  "0000-01-01",
  "10000-01-01",
  "2026-00-01",
  "2026-13-01",
  "2026-01-00",
  "2026-04-31",
  "2026-02-29",
  "1900-02-29",
])("rejects the noncanonical or impossible stored date %j", (value) => {
  expect(parseIsoDate(value)).toBeNull();
});

test("formats early years without interpreting them as twentieth-century dates", () => {
  expect(formatYear(1)).toBe("1");
  expect(formatYear(99)).toBe("99");
});

test.each(["1/2/2026", "01/2/2026", "1/02/2026", "01/02/2026", " \t1/2/2026 "])(
  "accepts optional day and month padding in typed date %j",
  (input) => {
    const constraints = { bounds: getDateBounds(undefined, undefined) };
    const result = parseInputDate(input, constraints);
    if (result.status !== "valid") throw new Error(`Expected ${input} to be a valid date.`);

    expect(result.date.toString()).toBe("2026-02-01");
    expect(formatInputDate(result.date)).toBe("01/02/2026");
  },
);

test.each(["", " \t\n "])("keeps blank typed input %j empty", (input) => {
  const constraints = { bounds: getDateBounds(undefined, undefined) };

  expect(parseInputDate(input, constraints)).toEqual({ status: "empty" });
});

test.each([
  "2026-02-01",
  "01-02-2026",
  "01/02/26",
  "001/02/2026",
  "01/002/2026",
  "01/01/0999",
  "31/02/2026",
  "29/02/1900",
])("reports invalid-date feedback for typed input %j", (input) => {
  const constraints = { bounds: getDateBounds("0001-01-01", "9999-12-31") };

  expect(parseInputDate(input, constraints)).toEqual({
    status: "invalid",
    message: "Enter a valid date in DD/MM/YYYY format.",
  });
});

test.each([
  ["10/03/2026", "2026-03-10"],
  ["11/03/2026", "2026-03-11"],
  ["17/03/2026", "2026-03-17"],
])("accepts %s within inclusive bounds", (input, expected) => {
  const constraints = {
    bounds: getDateBounds("2026-03-10", "2026-03-17"),
    isDateDisabled: (value: string) => value === "2026-03-12",
  };
  const result = parseInputDate(input, constraints);
  if (result.status !== "valid") throw new Error(`Expected ${input} to be within the bounds.`);

  expect(result.date.toString()).toBe(expected);
  expect(isDateUnavailable(result.date, constraints)).toBe(false);
});

test.each([
  ["09/03/2026", "2026-03-09"],
  ["18/03/2026", "2026-03-18"],
])("reports range feedback and unavailability for %s", (input, stored) => {
  const constraints = {
    bounds: getDateBounds("2026-03-10", "2026-03-17"),
    isDateDisabled: () => false,
  };
  const date = parseIsoDate(stored);
  if (!date) throw new Error(`Expected ${stored} to parse.`);

  expect(parseInputDate(input, constraints)).toEqual({
    status: "invalid",
    message: "Enter a date between 10/03/2026 and 17/03/2026.",
  });
  expect(isDateUnavailable(date, constraints)).toBe(true);
});

test("uses the canonical date to reject a disabled date inside the bounds", () => {
  const constraints = {
    bounds: getDateBounds("2026-03-10", "2026-03-17"),
    isDateDisabled: (value: string) => value === "2026-03-11",
  };
  const date = parseIsoDate("2026-03-11");
  if (!date) throw new Error("Expected a valid stored date.");

  expect(parseInputDate("11/3/2026", constraints)).toEqual({
    status: "invalid",
    message: "This date is unavailable.",
  });
  expect(isDateUnavailable(date, constraints)).toBe(true);
});

// Worker threads cannot reliably change Date's time zone through process.env.TZ.
test.each([
  {
    timeZone: "UTC",
    stored: "2011-12-30",
    input: "30/12/2011",
    next: "2011-12-31",
  },
  {
    timeZone: "Pacific/Apia",
    stored: "2011-12-30",
    input: "30/12/2011",
    next: "2011-12-31",
  },
  {
    timeZone: "Pacific/Kiritimati",
    stored: "1994-12-31",
    input: "31/12/1994",
    next: "1995-01-01",
  },
  {
    timeZone: "Europe/London",
    stored: "2026-03-29",
    input: "29/03/2026",
    next: "2026-03-30",
  },
  {
    timeZone: "America/New_York",
    stored: "2026-11-01",
    input: "01/11/2026",
    next: "2026-11-02",
  },
])(
  "preserves stored and typed dates across clock changes in $timeZone ($stored)",
  async ({ timeZone, stored, input, next }) => {
    const { stdout } = await runProcess(
      process.execPath,
      [vpxPath, timeZoneFixturePath, "--stored", stored, "--input", input, "--next", next],
      { encoding: "utf8", env: { ...process.env, TZ: timeZone }, timeout: 10_000 },
    );
    const result: unknown = JSON.parse(stdout);

    expect(result).toEqual({
      timeZone,
      stored,
      formatted: input,
      unavailable: false,
      typed: { status: "valid", value: stored, formatted: input },
      nextDateUnavailable: true,
    });
  },
  15_000,
);

test("follows the device's time zone when it changes from UTC", () => {
  onTestFinished(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });
  vi.useFakeTimers({ now: new Date("2026-03-01T23:00:00Z"), toFake: ["Date"] });

  vi.stubEnv("TZ", "UTC");
  expect(getToday().toString()).toBe("2026-03-01");

  vi.stubEnv("TZ", "Asia/Tokyo");
  expect(getToday().toString()).toBe("2026-03-02");
});
