import * as util from "node:util";

import {
  formatInputDate,
  getDateBounds,
  isDateUnavailable,
  parseInputDate,
  parseIsoDate,
  toIsoDate,
} from "#/shared/components/date-time-pickers/date-picker/lib";

const { values } = util.parseArgs({
  options: {
    stored: { type: "string" },
    input: { type: "string" },
    next: { type: "string" },
  },
});
const { stored, input, next } = values;
if (!stored || !input || !next) throw new Error("Expected stored, typed and next-date inputs.");

const date = parseIsoDate(stored);
const nextDate = parseIsoDate(next);
if (!date || !nextDate) throw new Error("Expected valid stored dates.");

const constraints = { bounds: getDateBounds(stored, stored) };
const typed = parseInputDate(input, constraints);
const typedResult =
  typed.status === "valid"
    ? { status: typed.status, value: toIsoDate(typed.date), formatted: formatInputDate(typed.date) }
    : typed;
const result = {
  timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  stored: toIsoDate(date),
  formatted: formatInputDate(date),
  unavailable: isDateUnavailable(date, constraints),
  typed: typedResult,
  nextDateUnavailable: isDateUnavailable(nextDate, constraints),
};

console.log(JSON.stringify(result));
